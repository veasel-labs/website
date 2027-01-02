import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const full = path.join(dir, entry.name);
      return entry.isDirectory() ? walk(full) : [full];
    }),
  );
  return files.flat();
}

async function readDoc(relativePath) {
  return readFile(path.join(root, relativePath), "utf8");
}

function assertNoTrailingPeriodInHeadings(content, label) {
  for (const match of content.matchAll(
    /<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1>/gi,
  )) {
    const text = match[2]
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim();
    assert.ok(
      !text.endsWith("."),
      `${label} has trailing period in <h${match[1]}>: ${JSON.stringify(text)}`,
    );
  }
}

describe("Ecosystem-First Overhaul (M4)", () => {
  it("positions all 8 product pillars and 3-audience switcher in EcosystemSwitcher and index", async () => {
    const switcher = await readDoc("src/components/EcosystemSwitcher.astro");
    const index = await readDoc("src/pages/index.astro");

    assert.match(switcher, /Individual Builders/);
    assert.match(switcher, /Teams &amp; Enterprises|Teams & Enterprises/);
    assert.match(switcher, /Home Labs/);
    assert.match(switcher, /data-audience-switcher/);
    assert.match(switcher, /data-pillar-explorer/);
    assert.match(switcher, /data-engine-switcher/);

    const pillars = [
      "Focus Studio 3.0",
      "Mission Control 2.0",
      "HD-2D World & Studios",
      "Native V CoW Rope Code IDE",
      "SolidJS + OpenTUI Terminal",
      "Native ATIF-v1.8 Evals",
      "Enterprise Self-Hosted",
      "agent-toolkit Catalog",
    ];
    for (const pillar of pillars) {
      assert.ok(
        switcher.includes(pillar),
        `EcosystemSwitcher must include pillar "${pillar}"`,
      );
    }

    assert.match(index, /<EcosystemSwitcher\b/);
    assert.match(index, /<StoryTheater\b/);
    assert.match(index, /<TopologyExplorer\b/);
    assert.match(index, /<SandboxShowcase\b/);
    assert.match(index, /<FaqAccordion\b/);
    assert.doesNotMatch(index, /<HeroMiniWorld\b/);
  });

  it("renders interactive 3-OS fail-closed SandboxShowcase and accessible FAQ accordion", async () => {
    const sandbox = await readDoc("src/components/SandboxShowcase.astro");
    const faq = await readDoc("src/components/FaqAccordion.astro");

    assert.match(sandbox, /Bubblewrap/);
    assert.match(sandbox, /Seatbelt/);
    assert.match(sandbox, /AppContainer \+ Job Object/);
    assert.match(sandbox, /VEASEL_MCP_STDIO_SANDBOX=require/);
    assert.match(sandbox, /VEASEL_SHELL_SANDBOX=require/);
    assert.match(sandbox, /data-sandbox-showcase/);

    assert.match(faq, /<details\b/);
    assert.match(faq, /<summary\b/);
  });

  it("ships /compare/ route, nav/footer links, and valid Schema.org JSON-LD", async () => {
    const layout = await readDoc("src/layouts/SiteLayout.astro");
    const index = await readDoc("src/pages/index.astro");
    const compare = await readDoc("src/pages/compare.astro");

    assert.match(layout, /href:\s*"\/compare\/"/);
    assert.match(layout, /\$\{basePath\}\/compare\//);
    assert.match(layout, /"@type":\s*"Organization"|"@type":"Organization"/);
    assert.match(layout, /application\/ld\+json/);

    assert.match(index, /softwareSchema/);
    assert.match(index, /faqSchema/);
    assert.match(index, /SoftwareApplication/);
    assert.match(index, /FAQPage/);
    assert.match(index, /application\/ld\+json/);

    assert.match(compare, /t3code/);
    assert.match(compare, /munder-difflin/);
    assert.match(compare, /multica/);
    assert.match(compare, /Bubblewrap/);
    assert.match(compare, /ATIF-v1\.8/);
    assert.match(compare, /MIT/);
  });

  it("keeps updated self-hosted and desktop docs aligned with M1-M3 capabilities", async () => {
    const selfHosted = await readDoc("src/pages/docs/self-hosted.astro");
    const desktop = await readDoc("src/pages/docs/desktop.astro");
    const homelab = await readDoc("src/pages/homelab.astro");

    assert.match(selfHosted, /magic-code/i);
    assert.match(selfHosted, /--remote/);
    assert.match(selfHosted, /--extract-web-dir/);
    assert.match(selfHosted, /VEASEL_WEB_DIR/);
    assert.match(selfHosted, /veasel-desktop --remote/);
    assert.match(selfHosted, /veasel node autostart/);
    assert.match(selfHosted, /\/v1\/autopilots/);
    assert.match(selfHosted, /Tailscale/i);
    assert.match(selfHosted, /OpenTofu/i);
    assert.match(selfHosted, /ArgoCD/i);
    assert.match(selfHosted, /veasel triage/);

    assert.match(desktop, /grove/);
    assert.match(desktop, /ember/);
    assert.match(desktop, /iris/);
    assert.match(desktop, /LimitsChip/);
    assert.match(desktop, /MemoryGraphPanel/);
    assert.match(desktop, /ImagePreview/);
    assert.match(desktop, /--extract-web-dir/);
    assert.match(desktop, /VEASEL_REMOTE_URL/);
    assert.match(desktop, /desktop-hubs\.json/);
    assert.match(desktop, /Hub Switcher/);
    assert.match(desktop, /0\.0\.17/);

    assert.match(homelab, /veasel-desktop --remote/);
    assert.match(homelab, /--extract-web-dir/);
  });

  it("enforces zero trailing periods in h1/h2/h3 headings across src/", async () => {
    const srcFiles = (await walk(path.join(root, "src"))).filter((f) =>
      f.endsWith(".astro"),
    );
    for (const file of srcFiles) {
      const content = await readFile(file, "utf8");
      assertNoTrailingPeriodInHeadings(content, path.relative(root, file));
    }
  });

  it("enforces zero em-dashes, zero heading periods, and valid JSON-LD across built dist/**/*.html when built", async () => {
    const distDir = path.join(root, "dist");
    if (!existsSync(distDir)) return;

    const htmlFiles = (await walk(distDir)).filter((f) => f.endsWith(".html"));
    assert.ok(htmlFiles.length > 0, "dist must contain built HTML files");

    for (const file of htmlFiles) {
      const rel = path.relative(root, file);
      const html = await readFile(file, "utf8");
      assert.ok(
        !html.includes("\u2014"),
        `${rel} must not contain em-dash (U+2014)`,
      );
      assertNoTrailingPeriodInHeadings(html, rel);

      for (const match of html.matchAll(
        /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
      )) {
        assert.doesNotThrow(
          () => JSON.parse(match[1]),
          `${rel} contains invalid JSON-LD`,
        );
      }
    }

    const builtIndex = await readFile(path.join(distDir, "index.html"), "utf8");
    assert.match(builtIndex, /SoftwareApplication/);
    assert.match(builtIndex, /FAQPage/);
    assert.match(builtIndex, /Organization/);
    assert.ok(existsSync(path.join(distDir, "compare", "index.html")));
  });
});
