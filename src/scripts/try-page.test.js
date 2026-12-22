import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");

async function readDoc(relativePath) {
  return readFile(path.join(root, relativePath), "utf8");
}

describe("Desktop-first /try/ and /start/ onboarding routes", () => {
  it("renders /try/ with Vulpi Desktop default installers, 3-step run, and 4-rung TUI progression", async () => {
    const tryPage = await readDoc("src/pages/try.astro");

    assert.match(tryPage, /Try Veasel Desktop in two minutes/);
    assert.match(tryPage, /verified-release\.json/);
    assert.match(tryPage, /immutableRelease/);
    assert.match(tryPage, /data-try-os-btn=/);
    assert.match(tryPage, /Linux \.AppImage/);
    assert.match(tryPage, /macOS \.dmg/);
    assert.match(tryPage, /Windows \.exe/);
    assert.match(tryPage, /SHA256SUMS/);

    // Mascots & Obsidian/Daylight theme pairing
    assert.match(tryPage, /v-logo\.png/);
    assert.match(tryPage, /veasel-companion-v8\.png/);
    assert.match(tryPage, /data-try-light-src/);
    assert.match(tryPage, /data-try-dark-src/);

    // 3-step first run + 4-rung progression ladder
    assert.match(tryPage, /Download and open Vulpi Desktop/);
    assert.match(tryPage, /Connect any provider or run \$0 local/);
    assert.match(tryPage, /Start in Auto context/);
    assert.match(tryPage, /RUNG 01/);
    assert.match(tryPage, /RUNG 02/);
    assert.match(tryPage, /RUNG 03/);
    assert.match(tryPage, /RUNG 04/);
    assert.match(tryPage, /Ctrl\+Shift\+T/);
    assert.match(tryPage, /Veasel OpenTUI/);
    assert.match(
      tryPage,
      /Headless CLI &amp; Self-Hosted|Headless CLI & Self-Hosted/,
    );

    // basePath support
    assert.match(tryPage, /import\.meta\.env\.BASE_URL/);
    assert.match(tryPage, /\$\{basePath\}\/docs\/quickstart\//);
    assert.match(tryPage, /\$\{basePath\}\/docs\/desktop\//);
    assert.match(tryPage, /\$\{basePath\}\/docs\/tui\//);
    assert.match(tryPage, /\$\{basePath\}\/downloads\//);
  });

  it("renders /start/ as an instant redirect to basePath + /try/ with accessible fallback", async () => {
    const startPage = await readDoc("src/pages/start.astro");

    assert.match(startPage, /const tryUrl = `\$\{basePath\}\/try\/`/);
    assert.match(startPage, /http-equiv="refresh"/);
    assert.match(startPage, /canonicalOverride=\{tryUrl\}/);
    assert.match(startPage, /window\.location\.replace\(tryUrl\)/);
    assert.match(startPage, /Continue to \/try\//);
    assert.match(startPage, /<SiteLayout/);
  });

  it("wires /try/ into navigation, docs, index, and browser-qa.mjs", async () => {
    const siteLayout = await readDoc("src/layouts/SiteLayout.astro");
    const docsLayout = await readDoc("src/layouts/DocsLayout.astro");
    const docsIndex = await readDoc("src/pages/docs/index.astro");
    const quickstart = await readDoc("src/pages/docs/quickstart.astro");
    const install = await readDoc("src/pages/docs/install.astro");
    const browserQa = await readDoc("scripts/browser-qa.mjs");

    assert.match(siteLayout, /href:\s*"\/try\/"/);
    assert.match(siteLayout, /\$\{basePath\}\/try\//);
    assert.match(docsLayout, /href:\s*"\/try\/"/);
    assert.match(docsIndex, /href:\s*"\/try\/"/);
    assert.match(docsIndex, /Get Started \(Desktop First\)/);
    assert.match(quickstart, /Sixty seconds to/);
    assert.match(quickstart, /Progressing to Terminal UI &amp; Headless CLI/);
    assert.match(install, /1\. Install Vulpi Desktop/);
    assert.match(install, /2\. Install Veasel CLI &amp; OpenTUI/);
    assert.match(install, /3\. Self-Hosted \/ Docker \/ Helm/);

    assert.match(browserQa, /ALL_ROUTES\s*=\s*\[[\s\S]*?"\/try\/"/);
    assert.match(browserQa, /AXE_ROUTES\s*=\s*\[[\s\S]*?"\/try\/"/);
  });

  it("builds dist/try/index.html and dist/start/index.html with valid basePath redirect when built", async () => {
    const distDir = path.join(root, "dist");
    if (!existsSync(distDir)) return;

    const tryHtmlPath = path.join(distDir, "try", "index.html");
    const startHtmlPath = path.join(distDir, "start", "index.html");
    assert.ok(existsSync(tryHtmlPath), "dist/try/index.html must exist");
    assert.ok(existsSync(startHtmlPath), "dist/start/index.html must exist");

    const startHtml = await readFile(startHtmlPath, "utf8");
    const isPagesBase = startHtml.includes("/website/try/");
    const expectedTarget = isPagesBase ? "/website/try/" : "/try/";
    assert.ok(
      startHtml.includes(`url=${expectedTarget}`),
      `dist/start/index.html meta refresh must target ${expectedTarget}`,
    );
    assert.ok(
      startHtml.includes(`href="${expectedTarget}"`),
      `dist/start/index.html fallback link must target ${expectedTarget}`,
    );
  });
});
