import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");

async function readDoc(relativePath) {
  return readFile(path.join(root, relativePath), "utf8");
}

describe("Marketing claims stay declarative and honest", () => {
  it("landing page declares the standard without Harbor Index claims", async () => {
    const index = await readDoc("src/pages/index.astro");
    const release = JSON.parse(await readDoc("src/data/verified-release.json"));
    // Tag advances via refresh-release automation; assert shape, not a pin.
    assert.match(release.tag, /^v\d+\.\d+\.\d+-next\.\d+$/);
    assert.match(release.source_commit, /^[0-9a-f]{40}$/);
    assert.match(index, /verified-release\.json/);
    assert.match(
      index,
      /immutableRelease = verifiedRelease\.immutable === true/,
    );
    assert.match(index, /Release downloads paused pending an immutable build/);
    assert.match(index, /\{release\}/);
    assert.match(index, /One native V platform/i);
    assert.match(index, /<StoryTheater\b/);
    assert.match(index, /<TopologyExplorer\b/);
    assert.doesNotMatch(index, /<HeroMiniWorld\b/);
    assert.match(index, /one-shot invoke/i);
    assert.match(index, /Graduated/);
    assert.match(index, /Reviewed shell \+ MCP calls/);
    assert.match(
      index,
      /Reviewed shell \+ MCP calls[\s\S]*?<small>READY<\/small>/,
    );
    assert.doesNotMatch(
      index,
      /Reviewed shell \+ MCP calls[\s\S]*?<small>PREVIEW<\/small>/,
    );
    assert.match(index, /DiffRenderable/);
    assert.match(index, /MarkdownRenderable|SolidJS \+ OpenTUI/);
    assert.match(index, /Ctrl\+P/);
    assert.match(index, /Compose/);
    assert.match(index, /mint/i);
    assert.match(index, /pixel/i);
    assert.match(index, /\$skill|\$<\/code> skill|\$<\/code>/);
    assert.match(index, /\/<\/code>.*@|autocomplete/i);
    assert.match(index, /VEASEL_MCP_STDIO_SANDBOX|MCP stdio sandbox/);
    assert.match(
      index,
      /cost schedule honesty|Honest dollars|pinned schedule/i,
    );
    assert.match(index, /Builder · SSE · json2|json2/);
    // Build Board: SolidJS + OpenTUI session client is READY (not EARLY):
    // mint shell, Ctrl+P, reviews, / @ $ autocomplete. ConPTY stays open.
    assert.match(
      index,
      /SolidJS \+ OpenTUI session client[\s\S]*?<small>READY<\/small>/,
    );
    assert.doesNotMatch(
      index,
      /SolidJS \+ OpenTUI session client[\s\S]*?<small>EARLY<\/small>/,
    );
    assert.doesNotMatch(index, /dual-path|experimental Solid/i);
    assert.match(index, /Harbor Index/);
    assert.match(index, /No Harbor Index|never invented|without inventing/i);
    assert.doesNotMatch(index, /Harbor Index score of|#\d+ on Harbor/i);
    assert.doesNotMatch(index, /v0\.43\.0|v1\.0\.0-next/);
    assert.doesNotMatch(index, /ConPTY.*(done|complete|READY)/i);
    assert.match(index, /Vulpi/);
    assert.doesNotMatch(index, /OPENTUI \+ ELECTRON/i);
  });

  it("docs hub and trust surfaces cover shipped capabilities", async () => {
    const readme = await readDoc("README.md");
    const docs = await readDoc("src/pages/docs/index.astro");
    const security = await readDoc("src/pages/docs/security.astro");
    const mcp = await readDoc("src/pages/docs/mcp.astro");
    const tui = await readDoc("src/pages/docs/tui.astro");
    const skills = await readDoc("src/pages/docs/skills.astro");
    const sessions = await readDoc("src/pages/docs/sessions.astro");
    const benchmarks = await readDoc("src/pages/benchmarks.astro");
    assert.match(docs, /The standard/);
    assert.match(security, /Approval is the product/);
    assert.match(mcp, /mcp-oauth\/refresh/);
    assert.match(mcp, /VEASEL_MCP_STDIO_SANDBOX/);
    assert.match(tui, /SolidJS \+ OpenTUI|SolidJS on/);
    assert.match(tui, /Ctrl\+P/);
    assert.match(tui, /Compose/);
    assert.match(tui, /mint/);
    assert.match(tui, /DiffRenderable/);
    assert.match(tui, /MarkdownRenderable/);
    assert.match(tui, /\$source\/skill|\$<\/kbd> to autocomplete/);
    assert.match(tui, /typo-tolerant|fuzzy/);
    assert.match(tui, /content washes/);
    assert.match(tui, /Context footers/);
    assert.match(tui, /systemLabel|system\/tool/);
    assert.match(tui, /VEASEL_TUI_REDUCED_MOTION/);
    assert.match(tui, /\/fleet/);
    assert.match(tui, /\/node/);
    assert.match(tui, /\/org/);
    assert.doesNotMatch(tui, /dual-path|experimental Solid/i);
    assert.match(docs, /SolidJS \+ OpenTUI/);
    const selfHosted = await readDoc("src/pages/docs/self-hosted.astro");
    assert.match(selfHosted, /veasel serve --self-hosted/);
    assert.match(selfHosted, /veasel-labs\/veasel-self-hosted/);
    assert.match(selfHosted, /AES-256-GCM/);
    assert.match(selfHosted, /veasel node run/);
    const architecture = await readDoc("src/pages/docs/architecture.astro");
    const faq = await readDoc("src/pages/docs/faq.astro");
    const downloads = await readDoc("src/pages/downloads.astro");
    assert.match(readme, /backend requires a bearer token/);
    assert.match(readme, /VEASEL_SHELL_ALLOW_UNSANDBOXED/);
    assert.doesNotMatch(readme, /local API has no application token/);
    assert.doesNotMatch(
      readme,
      /auto` permits unsandboxed fallback and `off` disables/,
    );
    assert.match(architecture, /Solid \+ OpenTUI|SolidJS \+ OpenTUI/);
    assert.match(faq, /SolidJS \+ OpenTUI/);
    assert.match(downloads, /Veasel Desktop/);
    assert.match(downloads, /Veasel Terminal/);
    assert.match(downloads, /immutable release/i);
    assert.match(downloads, /Desktop installers/);
    assert.match(
      downloads,
      /Homebrew ships separate casks for Veasel Desktop[\s\S]*?veasel-desktop[\s\S]*?veasel-code/,
    );
    assert.match(skills, /skills\/invoke/);
    assert.match(skills, /VEASEL_MCP_STDIO_SANDBOX/);
    assert.doesNotMatch(skills, /macOS\/Windows stay unsandboxed/i);
    assert.match(sessions, /Parallel read-only/);
    assert.match(sessions, /Cost schedule honesty/);
    assert.match(sessions, /prompt_cache_key|prompt-cache|cache counters/i);
    assert.match(benchmarks, /tui-startup-linux-x64-2026-12-19\.json/);
    assert.match(benchmarks, /cli-startup-linux-x64-2026-12-19\.json/);
    assert.match(benchmarks, /store-benchmark-linux-x64-2026-12-19\.json/);
    assert.match(benchmarks, /footprint-and-6dim-linux-x64-2026-12-19\.json/);
    assert.match(benchmarks, /id="methodology"/);
    assert.match(benchmarks, /tuiVersionP50|cli\.version\.wall\.medianMs/);
    assert.match(benchmarks, /tuiHelpP50|cli\.help\.wall\.medianMs/);
    assert.match(benchmarks, /tuiPtyP50|ptyConnectedMs\.wall\.medianMs/);
    assert.match(
      benchmarks,
      /Windows ConPTY interactive\s+smoke is still open/,
    );
    assert.match(benchmarks, /Not submitted/);
    assert.doesNotMatch(
      benchmarks,
      /Harbor Index score|submitted to Harbor Index/i,
    );
    const tuiStartup = JSON.parse(
      await readDoc(
        "public/data/benchmarks/tui-startup-linux-x64-2026-12-19.json",
      ),
    );
    assert.equal(tuiStartup.kind, "tui-startup");
    assert.ok(tuiStartup.cli.version.wall.medianMs > 0);
    assert.ok(tuiStartup.cli.help.wall.medianMs > 0);
    assert.ok(tuiStartup.ptyConnectedMs.wall.medianMs > 0);
    const footprint = JSON.parse(
      await readDoc(
        "public/data/benchmarks/footprint-and-6dim-linux-x64-2026-12-19.json",
      ),
    );
    assert.equal(footprint.schema, "veasel-6dim-benchmarks/v1");
    assert.equal(
      footprint.dimensions["2_full_app_binary_footprint"]
        .veasel_desktop_unstripped_mib,
      6.46,
    );
  });

  it("omits Electron and legacy Veasel version strings from marketing copy", async () => {
    const pagesAndComponents = [
      "src/pages/index.astro",
      "src/pages/compare.astro",
      "src/pages/evals.astro",
      "src/pages/benchmarks.astro",
      "src/pages/demo.astro",
      "src/pages/downloads.astro",
      "src/pages/docs/desktop.astro",
      "src/pages/docs/self-hosted.astro",
      "src/pages/docs/roadmap.astro",
      "src/pages/docs/architecture.astro",
      "src/components/BigNumbersStrip.astro",
      "src/components/BenchmarkCharts.astro",
      "src/components/ProductStage.astro",
      "src/components/WorldGallery.astro",
      "src/components/AtifExplorer.astro",
      "src/components/TraceExplorer.astro",
      "src/components/EcosystemSwitcher.astro",
      "src/components/StoryTheater.astro",
      "src/components/TopologyExplorer.astro",
      "src/components/SandboxShowcase.astro",
      "src/components/FaqAccordion.astro",
    ];
    for (const rel of pagesAndComponents) {
      const content = await readDoc(rel);
      assert.doesNotMatch(
        content,
        /\bElectron\b/i,
        `${rel} must not mention Electron`,
      );
      assert.doesNotMatch(
        content,
        /\b0\.(40|41|64|118|129)\.\d+-next\.\d+\b/,
        `${rel} must not reference legacy Veasel version strings`,
      );
    }
  });

  it("contains zero em-dashes (U+2014) across website/src", async () => {
    async function walk(dir) {
      const entries = await readdir(dir, { withFileTypes: true });
      const files = [];
      for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          files.push(...(await walk(full)));
        } else {
          files.push(full);
        }
      }
      return files;
    }
    const srcFiles = await walk(path.join(root, "src"));
    for (const file of srcFiles) {
      const text = await readFile(file, "utf8");
      assert.ok(
        !text.includes("\u2014"),
        `${path.relative(root, file)} must not contain em-dash (U+2014)`,
      );
    }
    const ogSvg = await readDoc("public/og-card.svg");
    assert.ok(
      !ogSvg.includes("\u2014"),
      "public/og-card.svg must not contain em-dash (U+2014)",
    );
  });
});
