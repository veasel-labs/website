import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");

async function readDoc(relativePath) {
  return readFile(path.join(root, relativePath), "utf8");
}

describe("Studio overhaul invariants (M1-M4)", () => {
  it("global.css removes Tailwind Slate hexes and render-blocking Google Fonts @import", async () => {
    const css = await readDoc("src/styles/global.css");
    assert.doesNotMatch(
      css,
      /#(?:0f172a|1e293b|334155|94a3b8|cbd5e1|e2e8f0|f8fafc)\b/i,
    );
    assert.doesNotMatch(css, /@import\s+url\([^)]*fonts\.googleapis\.com/i);
  });

  it("index.astro uses Control Deck + Focus Split Diff hero and excludes bento/quad card soup", async () => {
    const index = await readDoc("src/pages/index.astro");
    assert.match(index, /data-hero-control-deck/);
    assert.match(index, /data-workbench-stage/);
    assert.doesNotMatch(index, /\bbento-grid\b|\bvalue-grid-quad\b/);
    assert.doesNotMatch(index, /<HeroMiniWorld\b/);
  });

  it("WorldGallery.astro mounts world-atmosphere-canvas with pointer-events: none and bundled lazy import", async () => {
    const wg = await readDoc("src/components/WorldGallery.astro");
    assert.match(wg, /<canvas\b[^>]*class="[^"]*world-atmosphere-canvas[^"]*"/);
    assert.match(
      wg,
      /\.world-atmosphere-canvas\s*\{[^}]*pointer-events:\s*none;/s,
    );
    assert.match(wg, /import\(["']\.\.\/scripts\/world-atmosphere\.js["']\)/);
    assert.doesNotMatch(
      wg,
      /<script\b[^>]*\bis:inline\b[^>]*>[\s\S]*?world-atmosphere\.js[\s\S]*?<\/script>/,
    );
  });

  it("BenchmarkCharts.astro reads 2026-12-19 benchmark JSONs instead of hardcoding 35.3 ms", async () => {
    const charts = await readDoc("src/components/BenchmarkCharts.astro");
    assert.match(
      charts,
      /import\s+tuiStartupReport\s+from\s+["']\.\.\/\.\.\/public\/data\/benchmarks\/tui-startup-linux-x64-2026-12-19\.json["']/,
    );
    assert.match(
      charts,
      /import\s+footprintReport\s+from\s+["']\.\.\/\.\.\/public\/data\/benchmarks\/footprint-and-6dim-linux-x64-2026-12-19\.json["']/,
    );
    assert.doesNotMatch(charts, /35\.3\s*ms/i);
  });

  it("wires desktop-focus-daylight across ProductStage, demo, docs/desktop, and platform-data/index", async () => {
    const files = [
      "src/components/ProductStage.astro",
      "src/pages/demo.astro",
      "src/pages/docs/desktop.astro",
      "src/data/platform-data.ts",
    ];
    for (const file of files) {
      const content = await readDoc(file);
      assert.match(
        content,
        /desktop-focus-daylight/,
        `${file} should reference desktop-focus-daylight`,
      );
    }
    const index = await readDoc("src/pages/index.astro");
    assert.match(index, /focusDaylight/);
  });

  it("fixes loopback auth, MCP stdio sandbox default, V 0.5.3 pin, and HD-2D room names", async () => {
    const api = await readDoc("src/pages/docs/api.astro");
    const faq = await readDoc("src/pages/docs/faq.astro");
    const skills = await readDoc("src/pages/docs/skills.astro");
    const ack = await readDoc("src/pages/acknowledgments.astro");
    const demo = await readDoc("src/pages/demo.astro");
    const roadmap = await readDoc("src/pages/docs/roadmap.astro");

    for (const [name, content] of [
      ["src/pages/docs/api.astro", api],
      ["src/pages/docs/faq.astro", faq],
    ]) {
      assert.doesNotMatch(content, /no application token/i, name);
      assert.match(content, /bearer token/i, name);
    }

    for (const [name, content] of [
      ["src/pages/docs/skills.astro", skills],
      ["src/pages/docs/faq.astro", faq],
    ]) {
      assert.match(content, /VEASEL_MCP_STDIO_SANDBOX=require/, name);
    }

    assert.match(ack, /0\.5\.3/);
    assert.doesNotMatch(ack, /0\.5\.2/);

    const rooms = [
      "Engineering Village",
      "Guild Studio",
      "Refinery Forge",
      "Creative Studio",
    ];
    for (const [name, content] of [
      ["src/pages/demo.astro", demo],
      ["src/pages/docs/roadmap.astro", roadmap],
    ]) {
      assert.doesNotMatch(content, /Cozy Valley|Cyberpunk City/i, name);
      for (const room of rooms) {
        assert.match(
          content,
          new RegExp(room.replace(/\s+/g, "\\s+")),
          `${name} missing ${room}`,
        );
      }
    }
  });
});
