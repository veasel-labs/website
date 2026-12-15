import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");

async function readDoc(relativePath) {
  return readFile(path.join(root, relativePath), "utf8");
}

describe("WorldGallery and ProductStage HD-2D showcase", () => {
  it("bundles all 3 HD-2D dioramas and 4 hero portraits in public/world-art", async () => {
    const expectedAssets = [
      "public/world-art/village.webp",
      "public/world-art/studio.webp",
      "public/world-art/forge.webp",
      "public/world-art/portrait-architect.webp",
      "public/world-art/portrait-implementer.webp",
      "public/world-art/portrait-reviewer.webp",
      "public/world-art/portrait-security.webp",
    ];
    for (const rel of expectedAssets) {
      const info = await stat(path.join(root, rel));
      assert.ok(
        info.isFile() && info.size > 0,
        `${rel} must be a non-empty file`,
      );
    }
  });

  it("renders the 4-hero archetype roster, 3 HD-2D dioramas, keyboard tablist, and station pins", async () => {
    const worldGallery = await readDoc("src/components/WorldGallery.astro");

    assert.match(worldGallery, /Enter Veasel World/);
    assert.match(worldGallery, /ModelRoleRouter/);
    assert.match(worldGallery, /batch_read_tools \+ CoW Rope/);
    assert.match(worldGallery, /Two-Stage Spec → Quality Gate/);
    assert.match(worldGallery, /Fail-Closed OS Sandbox/);

    for (const portrait of [
      "portrait-architect.webp",
      "portrait-implementer.webp",
      "portrait-reviewer.webp",
      "portrait-security.webp",
    ]) {
      assert.match(worldGallery, new RegExp(portrait));
    }

    for (const diorama of ["village.webp", "studio.webp", "forge.webp"]) {
      assert.match(worldGallery, new RegExp(diorama));
    }

    assert.match(worldGallery, /role="tablist"/);
    assert.match(worldGallery, /ArrowRight/);
    assert.match(worldGallery, /ArrowLeft/);
    assert.match(worldGallery, /data-station-pin=/);
    assert.match(worldGallery, /data-station-chip=/);
    assert.doesNotMatch(
      worldGallery,
      /desktop-world-(cozy|cyberpunk|interior)/,
      "WorldGallery must not reference legacy World screenshots",
    );
  });

  it("replaces legacy World screenshots in ProductStage with HD-2D dioramas", async () => {
    const productStage = await readDoc("src/components/ProductStage.astro");

    assert.match(productStage, /world-art\/village\.webp/);
    assert.match(productStage, /world-art\/studio\.webp/);
    assert.match(productStage, /world-art\/forge\.webp/);
    assert.doesNotMatch(
      productStage,
      /desktop-world-(cozy|cyberpunk|interior)/,
      "ProductStage must not reference legacy World screenshots",
    );
  });

  it("embeds the mini live hero agent roster strip in index.astro and npm CLI wrapper in downloads.astro", async () => {
    const index = await readDoc("src/pages/index.astro");
    const downloads = await readDoc("src/pages/downloads.astro");
    const globalCss = await readDoc("src/styles/global.css");

    assert.match(index, /vulpi-roster-strip/);
    for (const portrait of [
      "portrait-architect.webp",
      "portrait-implementer.webp",
      "portrait-reviewer.webp",
      "portrait-security.webp",
    ]) {
      assert.match(index, new RegExp(`world-art/${portrait}`));
    }

    assert.match(downloads, /npm i -g veasel-code/);
    assert.match(downloads, /npx veasel-code/);
    assert.match(downloads, /NPM CLI WRAPPER/i);

    const hearthMatches = globalCss.match(/--hearth-hairline:/g) ?? [];
    assert.ok(
      hearthMatches.length >= 2,
      "global.css must define --hearth-hairline for both light and dark themes",
    );
  });

  it("promotes WorldGallery above ProductStage and BenchmarkCharts right after BigNumbersStrip in index.astro", async () => {
    const index = await readDoc("src/pages/index.astro");
    const bigNumbersPos = index.indexOf("<BigNumbersStrip");
    const worldGalleryPos = index.indexOf("<WorldGallery");
    const productStagePos = index.indexOf("<ProductStage");
    const benchmarkChartsPos = index.indexOf("<BenchmarkCharts");

    assert.ok(bigNumbersPos > -1, "index.astro must render BigNumbersStrip");
    assert.ok(worldGalleryPos > -1, "index.astro must render WorldGallery");
    assert.ok(productStagePos > -1, "index.astro must render ProductStage");
    assert.ok(
      benchmarkChartsPos > -1,
      "index.astro must render BenchmarkCharts",
    );
    assert.ok(
      bigNumbersPos < worldGalleryPos,
      "WorldGallery must render after BigNumbersStrip",
    );
    assert.ok(
      worldGalleryPos < productStagePos,
      "WorldGallery must render before ProductStage",
    );
    assert.ok(
      worldGalleryPos < benchmarkChartsPos,
      "WorldGallery must render before BenchmarkCharts",
    );
  });

  it("renders all 4 visible interactive agent tokens with portraits and activity bubbles across all 3 dioramas", async () => {
    const worldGallery = await readDoc("src/components/WorldGallery.astro");

    assert.match(worldGallery, /id="world"/);
    assert.match(worldGallery, /scroll-margin-top:\s*84px/);
    assert.match(worldGallery, /data-archetype-card=/);
    assert.match(worldGallery, /data-agent-token=/);
    assert.match(worldGallery, /world-agent-bubble/);
    assert.match(worldGallery, /world-agent-avatar/);
    assert.match(worldGallery, /world-agent-beacon/);

    const expectedActivities = [
      // Engineering Village
      "Routing spec · ModelRoleRouter",
      "Editing editor_buffer.v",
      "Spec → Quality gate",
      "Bubblewrap sandbox · OK",
      // Guild Studio
      "Synthesizing ADR-0002",
      "batch_read_tools (12 files)",
      "Auditing PR #940 diff",
      "Verifying SHA-256 digests",
      // Refinery Forge
      "Forging worktree commit",
      "Running 138 V test suites",
      "Checking O_CLOEXEC & ACLs",
      "Queued FIFO merge #940",
    ];
    for (const activity of expectedActivities) {
      assert.ok(
        worldGallery.includes(activity),
        `WorldGallery must include visible agent activity bubble "${activity}"`,
      );
    }

    // All 4 hero agents must be placed in all 3 scenes (3 placements per hero ID)
    for (const heroId of ["architect", "implementer", "reviewer", "security"]) {
      const matches = worldGallery.match(new RegExp(`id:\\s*"${heroId}"`, "g"));
      assert.ok(
        (matches?.length ?? 0) >= 4,
        `Hero "${heroId}" must appear in archetypes and all 3 diorama scenes`,
      );
    }
  });
});
