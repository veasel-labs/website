import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distDir = path.join(root, "dist");

const ALL_ROUTES = [
  "/",
  "/try/",
  "/individuals/",
  "/enterprise/",
  "/homelab/",
  "/deploy/",
  "/compare/",
  "/benchmarks/",
  "/evals/",
  "/demo/",
  "/downloads/",
  "/docs/",
  "/docs/desktop/",
  "/docs/tui/",
  "/docs/self-hosted/",
  "/docs/security/",
  "/docs/api/",
];

const AXE_ROUTES = [
  "/",
  "/try/",
  "/individuals/",
  "/enterprise/",
  "/homelab/",
  "/deploy/",
  "/compare/",
];

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "mobile", width: 390, height: 844 },
];

const THEMES = ["dark", "light"];

const MAX_DOM_CONTENT_LOADED_MS = 3000;
const MAX_HOME_JS_BYTES = 1024 * 1024; // 1 MiB static-first JS budget on /

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".json": "application/json; charset=utf-8",
  ".cast": "application/x-asciicast; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".ico": "image/x-icon",
};

async function detectBasePath() {
  if (!existsSync(distDir)) {
    throw new Error(
      `Missing ${distDir}. Run "npm run build" or "VERCEL=1 npm run build" before test:browser.`,
    );
  }
  const indexHtml = await readFile(path.join(distDir, "index.html"), "utf8");
  if (
    /(?:href|src)=["']\/website\//.test(indexHtml) ||
    /https:\/\/veasel-labs\.github\.io\/website\//.test(indexHtml)
  ) {
    return "/website";
  }
  return "";
}

async function resolveDistFile(basePath, pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }

  let relative;
  if (basePath) {
    if (decoded === basePath) {
      relative = "";
    } else if (decoded.startsWith(`${basePath}/`)) {
      relative = decoded.slice(basePath.length + 1);
    } else {
      return null;
    }
  } else {
    relative = decoded.replace(/^\//, "");
  }

  if (relative.includes("\\") || relative.includes("\0")) return null;

  const target = path.resolve(distDir, relative);
  if (target !== distDir && !target.startsWith(`${distDir}${path.sep}`)) {
    return null;
  }

  const candidates =
    relative === "" || decoded.endsWith("/")
      ? [path.join(target, "index.html")]
      : [target, path.join(target, "index.html"), `${target}.html`];

  for (const candidate of candidates) {
    if (
      candidate !== distDir &&
      !candidate.startsWith(`${distDir}${path.sep}`)
    ) {
      continue;
    }
    try {
      const info = await stat(candidate);
      if (info.isFile()) return candidate;
    } catch {
      // Try next candidate
    }
  }
  return null;
}

function startStaticServer(basePath) {
  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url ?? "/", "http://127.0.0.1");
    if (basePath && reqUrl.pathname === "/") {
      res.writeHead(302, { Location: `${basePath}/` });
      res.end();
      return;
    }
    const file = await resolveDistFile(basePath, reqUrl.pathname);
    if (!file) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end(`Not found: ${reqUrl.pathname}`);
      return;
    }
    const ext = path.extname(file).toLowerCase();
    const contentType = MIME_TYPES[ext] ?? "application/octet-stream";
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": contentType });
    res.end(body);
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      if (!addr || typeof addr === "string") {
        reject(new Error("Failed to bind loopback HTTP server"));
        return;
      }
      resolve({ server, origin: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function formatAxeViolations(route, theme, violations) {
  return violations
    .map((v) => {
      const targets = v.nodes
        .slice(0, 3)
        .map((n) => `    node: ${n.target.join(" ")} -> ${n.failureSummary}`)
        .join("\n");
      return `- [${route}][theme=${theme}] ${v.impact?.toUpperCase()} ${v.id}: ${v.help}\n${targets}`;
    })
    .join("\n");
}

async function run() {
  const basePath = await detectBasePath();
  const { server, origin } = await startStaticServer(basePath);
  const routeUrl = (route) => `${origin}${basePath}${route}`;

  const browser = await chromium.launch({ headless: true });
  const failures = [];
  let checksCompleted = 0;

  try {
    // 1. Matrix sweep: 16 routes x 3 viewports x 2 themes (plus SEO + Axe on primary routes)
    for (const viewport of VIEWPORTS) {
      for (const theme of THEMES) {
        const context = await browser.newContext({
          viewport: { width: viewport.width, height: viewport.height },
          colorScheme: theme,
        });
        await context.addInitScript((mode) => {
          try {
            localStorage.setItem("veasel-theme", mode);
          } catch {
            // Ignore storage errors
          }
        }, theme);

        const page = await context.newPage();
        let activeLabel = "";
        let pageErrors = [];
        let consoleErrors = [];
        let httpErrors = [];

        page.on("pageerror", (err) => {
          pageErrors.push(`${activeLabel}: pageerror: ${err.message}`);
        });
        page.on("console", (msg) => {
          if (msg.type() === "error") {
            consoleErrors.push(`${activeLabel}: console.error: ${msg.text()}`);
          }
        });
        page.on("response", (res) => {
          if (res.status() >= 400) {
            httpErrors.push(
              `${activeLabel}: HTTP ${res.status()} ${res.url()}`,
            );
          }
        });

        for (const route of ALL_ROUTES) {
          activeLabel = `${route} [${viewport.name}/${theme}]`;
          pageErrors = [];
          consoleErrors = [];
          httpErrors = [];

          const jsBytes = { total: 0 };
          const onScriptResponse = (res) => {
            if (res.status() >= 200 && res.status() < 400) {
              const req = res.request();
              if (
                req.resourceType() === "script" ||
                /\.(?:m?js)(?:\?|$)/i.test(res.url())
              ) {
                const len = Number(res.headers()["content-length"] ?? 0);
                if (Number.isFinite(len) && len > 0) jsBytes.total += len;
              }
            }
          };
          page.on("response", onScriptResponse);

          await page.goto(routeUrl(route), { waitUntil: "load" });
          await page.evaluate(() => document.fonts?.ready);

          page.off("response", onScriptResponse);

          failures.push(...pageErrors, ...consoleErrors, ...httpErrors);

          const layoutCheck = await page.evaluate(() => {
            const doc = document.documentElement;
            const brokenImages = Array.from(
              document.querySelectorAll("img[src]"),
            )
              .filter((img) => img.complete && img.naturalWidth === 0)
              .map((img) => img.getAttribute("src") ?? "(unknown)");

            const navEntries = performance.getEntriesByType("navigation");
            const nav = navEntries[0];
            const domContentLoadedMs = nav
              ? nav.domContentLoadedEventEnd - nav.fetchStart
              : 0;

            return {
              theme: doc.dataset.theme,
              scrollWidth: doc.scrollWidth,
              clientWidth: doc.clientWidth,
              brokenImages,
              domContentLoadedMs,
            };
          });

          if (layoutCheck.theme !== theme) {
            failures.push(
              `${activeLabel}: expected data-theme=${theme}, got ${layoutCheck.theme}`,
            );
          }
          if (layoutCheck.scrollWidth > layoutCheck.clientWidth + 2) {
            failures.push(
              `${activeLabel}: horizontal overflow scrollWidth=${layoutCheck.scrollWidth} > clientWidth=${layoutCheck.clientWidth}`,
            );
          }
          if (layoutCheck.brokenImages.length > 0) {
            failures.push(
              `${activeLabel}: broken images: ${layoutCheck.brokenImages.join(", ")}`,
            );
          }
          if (layoutCheck.domContentLoadedMs > MAX_DOM_CONTENT_LOADED_MS) {
            failures.push(
              `${activeLabel}: domContentLoaded ${Math.round(layoutCheck.domContentLoadedMs)}ms exceeded ${MAX_DOM_CONTENT_LOADED_MS}ms`,
            );
          }

          if (
            route === "/" &&
            viewport.name === "desktop" &&
            theme === "dark"
          ) {
            if (jsBytes.total > MAX_HOME_JS_BYTES) {
              failures.push(
                `${activeLabel}: total JS bytes ${jsBytes.total} exceeded budget ${MAX_HOME_JS_BYTES}`,
              );
            }
          }

          // SEO & JSON-LD checks on desktop dark pass
          if (viewport.name === "desktop" && theme === "dark") {
            const seo = await page.evaluate(() => {
              const title = document.title.trim();
              const desc =
                document
                  .querySelector('meta[name="description"]')
                  ?.getAttribute("content")
                  ?.trim() ?? "";
              const canonical =
                document
                  .querySelector('link[rel="canonical"]')
                  ?.getAttribute("href")
                  ?.trim() ?? "";
              const ogTitle =
                document
                  .querySelector('meta[property="og:title"]')
                  ?.getAttribute("content")
                  ?.trim() ?? "";
              const ogDesc =
                document
                  .querySelector('meta[property="og:description"]')
                  ?.getAttribute("content")
                  ?.trim() ?? "";
              const ogImage =
                document
                  .querySelector('meta[property="og:image"]')
                  ?.getAttribute("content")
                  ?.trim() ?? "";
              const jsonLd = Array.from(
                document.querySelectorAll('script[type="application/ld+json"]'),
              ).map((el) => el.textContent ?? "");
              return {
                title,
                desc,
                canonical,
                ogTitle,
                ogDesc,
                ogImage,
                jsonLd,
              };
            });

            if (!seo.title) failures.push(`${activeLabel}: empty <title>`);
            if (!seo.desc)
              failures.push(`${activeLabel}: empty meta description`);
            if (!seo.canonical)
              failures.push(`${activeLabel}: missing canonical link`);
            if (!seo.ogTitle) failures.push(`${activeLabel}: missing og:title`);
            if (!seo.ogDesc)
              failures.push(`${activeLabel}: missing og:description`);
            if (!seo.ogImage) failures.push(`${activeLabel}: missing og:image`);

            if (route === "/") {
              if (seo.jsonLd.length < 2) {
                failures.push(
                  `${activeLabel}: expected >=2 JSON-LD blocks on /, found ${seo.jsonLd.length}`,
                );
              }
              const parsedTypes = [];
              for (const raw of seo.jsonLd) {
                try {
                  const parsed = JSON.parse(raw);
                  if (parsed?.["@type"]) parsedTypes.push(parsed["@type"]);
                } catch (err) {
                  failures.push(
                    `${activeLabel}: invalid JSON-LD (${err.message})`,
                  );
                }
              }
              for (const requiredType of [
                "Organization",
                "SoftwareApplication",
                "FAQPage",
              ]) {
                if (!parsedTypes.includes(requiredType)) {
                  failures.push(
                    `${activeLabel}: missing JSON-LD @type=${requiredType}`,
                  );
                }
              }
            }
          }

          // WCAG 2.2 AA accessibility check via AxeBuilder on primary routes across both themes at desktop
          if (viewport.name === "desktop" && AXE_ROUTES.includes(route)) {
            await page.waitForTimeout(650);
            const axe = await new AxeBuilder({ page })
              .withTags([
                "wcag2a",
                "wcag2aa",
                "wcag21a",
                "wcag21aa",
                "wcag22aa",
              ])
              .analyze();
            const seriousOrCritical = axe.violations.filter(
              (v) => v.impact === "critical" || v.impact === "serious",
            );
            if (seriousOrCritical.length > 0) {
              failures.push(
                formatAxeViolations(route, theme, seriousOrCritical),
              );
            }
          }

          checksCompleted += 1;
        }

        await context.close();
      }
    }

    // 2. Interactive checks on Desktop
    {
      const context = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        colorScheme: "dark",
      });
      await context.addInitScript(() => {
        try {
          localStorage.setItem("veasel-theme", "dark");
        } catch {}
      });
      const page = await context.newPage();
      const interactiveErrors = [];
      page.on("pageerror", (err) =>
        interactiveErrors.push(`interactive pageerror: ${err.message}`),
      );
      page.on("console", (msg) => {
        if (msg.type() === "error") {
          interactiveErrors.push(`interactive console.error: ${msg.text()}`);
        }
      });

      await page.goto(routeUrl("/"), { waitUntil: "load" });

      // 2a. For Humans / For Agents toggle loads clean Markdown mirror
      const agentsToggle = page.locator('[data-agent-mode="agents"]');
      const humansToggle = page.locator('[data-agent-mode="humans"]');
      const agentPanel = page.locator("[data-agent-panel]");
      await agentsToggle.click();
      await agentPanel.waitFor({ state: "visible" });
      await page.waitForFunction(() => {
        const el = document.querySelector("[data-agent-preview] code");
        return Boolean(
          el && el.textContent && el.textContent.includes("Source:"),
        );
      });
      const agentOverflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth + 2,
      );
      assert.equal(
        agentOverflow,
        false,
        "Opening For Agents panel must not cause horizontal overflow",
      );
      await humansToggle.click();
      assert.equal(await agentPanel.isHidden(), true);

      // 2b. Nav dropdowns open and close on Escape
      for (const id of ["product", "solutions", "resources", "community"]) {
        const dropdown = page.locator(`details[data-nav-dropdown="${id}"]`);
        const summary = dropdown.locator("summary");
        await summary.click();
        assert.equal(
          await dropdown.evaluate((el) => el.open),
          true,
          `Dropdown "${id}" should open on click`,
        );
        await page.keyboard.press("Escape");
        assert.equal(
          await dropdown.evaluate((el) => el.open),
          false,
          `Dropdown "${id}" should close on Escape`,
        );
      }

      // 2b. Dynamic Hero Audience CTAs on /
      const ctaIndividuals = page.locator(
        '[data-hero-cta-group="individuals"]',
      );
      const ctaTeams = page.locator('[data-hero-cta-group="teams"]');
      const ctaHomelabs = page.locator('[data-hero-cta-group="homelabs"]');

      await page.locator('[data-hero-mode-btn="teams"]').click();
      await ctaTeams.waitFor({ state: "visible" });
      assert.equal(await ctaTeams.isVisible(), true);
      assert.equal(await ctaIndividuals.isHidden(), true);
      assert.equal(await ctaHomelabs.isHidden(), true);

      await page.locator('[data-hero-mode-btn="homelabs"]').click();
      await ctaHomelabs.waitFor({ state: "visible" });
      assert.equal(await ctaHomelabs.isVisible(), true);
      assert.equal(await ctaIndividuals.isHidden(), true);
      assert.equal(await ctaTeams.isHidden(), true);

      await page.locator('[data-hero-mode-btn="individuals"]').click();
      await ctaIndividuals.waitFor({ state: "visible" });
      assert.equal(await ctaIndividuals.isVisible(), true);
      assert.equal(await ctaTeams.isHidden(), true);
      assert.equal(await ctaHomelabs.isHidden(), true);

      // 2c. Deploy Hub /deploy/ filter tabs
      await page.goto(routeUrl("/deploy/"), { waitUntil: "load" });
      const deployCards = page.locator("[data-deploy-card]");
      assert.equal(
        await deployCards.count(),
        7,
        "/deploy/ should render 7 primitives",
      );
      await page.locator('[data-deploy-filter="k8s-gitops"]').click();
      const visibleAfterFilter = await page.evaluate(() =>
        Array.from(document.querySelectorAll("[data-deploy-card]"))
          .filter((el) => !el.hidden)
          .map((el) => el.getAttribute("data-deploy-category")),
      );
      assert.deepEqual(visibleAfterFilter, ["k8s-gitops", "k8s-gitops"]);

      await page.locator('[data-deploy-filter="all"]').click();
      const visibleAll = await page.evaluate(
        () =>
          Array.from(document.querySelectorAll("[data-deploy-card]")).filter(
            (el) => !el.hidden,
          ).length,
      );
      assert.equal(visibleAll, 7);

      // Interactive AtifExplorer check on /evals/ (dynamic DOM must retain styles)
      await page.goto(routeUrl("/evals/"), { waitUntil: "load" });
      await page.locator('[data-atif-filter="tools"]').click();
      await page.locator('[data-atif-filter="all"]').click();
      const atifStepBtn = page.locator(".atif-step-btn").nth(1);
      await atifStepBtn.click();
      const atifStyleCheck = await page.evaluate(() => {
        const btn = document.querySelector(".atif-step-btn");
        const chip = document.querySelector(".atif-check-chip");
        const pre = document.querySelector(".atif-detail-body pre");
        return {
          btnDisplay: btn ? getComputedStyle(btn).display : "",
          btnTextAlign: btn ? getComputedStyle(btn).textAlign : "",
          chipBorderStyle: chip ? getComputedStyle(chip).borderTopStyle : "",
          preOverflowX: pre ? getComputedStyle(pre).overflowX : "",
          overflow:
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth + 2,
        };
      });
      assert.equal(
        atifStyleCheck.btnDisplay,
        "grid",
        "Dynamic .atif-step-btn must keep CSS grid layout after interaction",
      );
      assert.equal(
        atifStyleCheck.btnTextAlign,
        "left",
        "Dynamic .atif-step-btn must keep left alignment after interaction",
      );
      assert.equal(
        atifStyleCheck.chipBorderStyle,
        "solid",
        "Dynamic .atif-check-chip must keep pill border styling after interaction",
      );
      assert.equal(
        atifStyleCheck.preOverflowX,
        "auto",
        "Dynamic .atif-detail pre must scroll horizontally instead of overflowing",
      );
      assert.equal(
        atifStyleCheck.overflow,
        false,
        "/evals/ must not overflow horizontally after clicking AtifExplorer steps",
      );

      // Interactive TraceExplorer check on /benchmarks/ (dynamic DOM must retain styles)
      await page.goto(routeUrl("/benchmarks/"), { waitUntil: "load" });
      const traceFilter = page.locator("[data-trace-filter]").nth(1);
      await traceFilter.click();
      const traceStyleCheck = await page.evaluate(() => {
        const row = document.querySelector(".trace-span-row");
        return {
          rowDisplay: row ? getComputedStyle(row).display : "",
          overflow:
            document.documentElement.scrollWidth >
            document.documentElement.clientWidth + 2,
        };
      });
      assert.equal(
        traceStyleCheck.rowDisplay,
        "grid",
        "Dynamic .trace-span-row must keep CSS grid layout after interaction",
      );
      assert.equal(
        traceStyleCheck.overflow,
        false,
        "/benchmarks/ must not overflow horizontally after filtering TraceExplorer",
      );

      failures.push(...interactiveErrors);
      await context.close();
    }

    // 3. Reduced-motion check on /
    {
      const context = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        reducedMotion: "reduce",
      });
      const page = await context.newPage();
      const rmErrors = [];
      page.on("pageerror", (err) =>
        rmErrors.push(`reduced-motion pageerror: ${err.message}`),
      );
      page.on("console", (msg) => {
        if (msg.type() === "error") {
          rmErrors.push(`reduced-motion console.error: ${msg.text()}`);
        }
      });

      await page.goto(routeUrl("/"), { waitUntil: "load" });
      const rmCheck = await page.evaluate(() => ({
        matches: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        unrevealedCount: Array.from(
          document.querySelectorAll("[data-reveal]"),
        ).filter((el) => !el.classList.contains("is-revealed")).length,
      }));
      assert.equal(rmCheck.matches, true);
      assert.equal(
        rmCheck.unrevealedCount,
        0,
        "All [data-reveal] nodes should be immediately revealed under reduced motion",
      );
      failures.push(...rmErrors);
      await context.close();
    }
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }

  if (failures.length > 0) {
    console.error(
      `Browser QA failed with ${failures.length} issue(s) across ${checksCompleted} route checks:`,
    );
    for (const failure of failures) {
      console.error(failure);
    }
    process.exitCode = 1;
    return;
  }

  console.log(
    `Browser QA passed: ${checksCompleted} route/viewport/theme checks (base="${basePath || "/"}"), interactive nav/hero/deploy checks, reduced-motion check, SEO/JSON-LD checks, and WCAG 2.2 AA Axe scans.`,
  );
}

run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
