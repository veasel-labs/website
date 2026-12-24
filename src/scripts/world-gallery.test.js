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
  it("bundles all HD-2D dioramas, 6 hero portraits, and 3 critter sprites in public/world-art", async () => {
    const expectedAssets = [
      "public/world-art/open-world-mmo.webp",
      "public/world-art/village.webp",
      "public/world-art/studio.webp",
      "public/world-art/forge.webp",
      "public/world-art/creative-atelier.webp",
      "public/world-art/portrait-architect.webp",
      "public/world-art/portrait-implementer.webp",
      "public/world-art/portrait-reviewer.webp",
      "public/world-art/portrait-security.webp",
      "public/world-art/portrait-director.webp",
      "public/world-art/portrait-curator.webp",
      "public/world-art/critter-owl.webp",
      "public/world-art/critter-cat.webp",
      "public/world-art/critter-hedgehog.webp",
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
    assert.match(worldGallery, /Strict OS Sandbox/);

    for (const portrait of [
      "portrait-architect.webp",
      "portrait-implementer.webp",
      "portrait-reviewer.webp",
      "portrait-security.webp",
      "portrait-director.webp",
      "portrait-curator.webp",
      "critter-owl.webp",
      "critter-cat.webp",
      "critter-hedgehog.webp",
    ]) {
      assert.match(worldGallery, new RegExp(portrait));
    }

    for (const diorama of [
      "open-world-mmo.webp",
      "village.webp",
      "studio.webp",
      "forge.webp",
      "creative-atelier.webp",
    ]) {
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

  it("places dedicated HD-2D WorldGallery showcase lower on index.astro after ProductStage and BenchmarkCharts", async () => {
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
      productStagePos < bigNumbersPos,
      "ProductStage must render before BigNumbersStrip",
    );
    assert.ok(
      bigNumbersPos < worldGalleryPos,
      "WorldGallery must render after BigNumbersStrip",
    );
    assert.ok(
      benchmarkChartsPos < worldGalleryPos,
      "WorldGallery must render after BenchmarkCharts",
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

    // All 4 hero agents must be placed in all 5 scenes (6+ total id matches per hero)
    for (const heroId of ["architect", "implementer", "reviewer", "security"]) {
      const matches = worldGallery.match(new RegExp(`id:\\s*"${heroId}"`, "g"));
      assert.ok(
        (matches?.length ?? 0) >= 6,
        `Hero "${heroId}" must appear in archetypes and all 5 diorama scenes`,
      );
    }
  });

  it("renders full-body animated HD-2D NPCs with idle/walk/working states, 4-col switcher, and agy copy", async () => {
    const worldGallery = await readDoc("src/components/WorldGallery.astro");
    const gitattributes = await readDoc(".gitattributes");

    // 5-column desktop scene switcher and updated Guild Hall harness copy
    assert.match(
      worldGallery,
      /\.world-switcher\s*\{[\s\S]*?grid-template-columns:\s*repeat\(5,\s*minmax\(0,\s*1fr\)\)/,
    );
    assert.match(worldGallery, /Antigravity CLI \(agy\)/);
    assert.match(worldGallery, /Copilot/);
    assert.match(worldGallery, /Cursor/);

    // Full-body RPG pixel-art NPC sprites inside .world-agent-avatar (no circular portrait img directly inside .world-agent-avatar)
    assert.match(
      worldGallery,
      /class=\{`world-npc-sprite world-npc-\$\{hero\.id\}`\}/,
    );
    assert.match(worldGallery, /hero-lyra-fullbody\.webp/);
    assert.match(worldGallery, /hero-rowan-fullbody\.webp/);
    assert.match(worldGallery, /hero-sora-fullbody\.webp/);
    assert.match(worldGallery, /hero-kael-fullbody\.webp/);
    assert.match(worldGallery, /npc-aura/);
    assert.match(worldGallery, /npc-work-sparks/);
    assert.doesNotMatch(
      worldGallery,
      /<span class="world-agent-avatar">\s*<img/,
      ".world-agent-avatar must render full-body NPC sprites instead of circular portrait images",
    );

    // State and facing attributes + reduced-motion support + autonomous waypoint loop
    assert.match(worldGallery, /data-npc-state=/);
    assert.match(worldGallery, /data-facing=/);
    assert.match(worldGallery, /data-npc-state="walk"/);
    assert.match(worldGallery, /data-npc-state="working"/);
    assert.match(worldGallery, /data-facing="left"/);
    assert.match(worldGallery, /prefers-reduced-motion:\s*reduce/);
    assert.match(worldGallery, /clampCoord/);
    assert.match(worldGallery, /mountWorldGameEngine/);
    assert.match(worldGallery, /open-world-mmo\.webp/);
    assert.match(worldGallery, /creative-atelier\.webp/);

    // Verify all 5 scenes define bounds and all 20 NPC placements stay strictly within their room bounds
    const sceneIds = ["openworld", "village", "studio", "forge", "creative"];
    const wpCoords = [...worldGallery.matchAll(/waypoints:\s*\[([\s\S]*?)\]/g)];
    assert.equal(
      wpCoords.length,
      20,
      "All 20 NPC placements across the 5 scenes must define waypoints",
    );

    sceneIds.forEach((sceneId, sceneIdx) => {
      const boundsRe = new RegExp(
        `id:\\s*"${sceneId}"[\\s\\S]*?bounds:\\s*\\{\\s*minX:\\s*(\\d+),\\s*maxX:\\s*(\\d+),\\s*minY:\\s*(\\d+),\\s*maxY:\\s*(\\d+)\\s*\\}`,
      );
      const boundsMatch = worldGallery.match(boundsRe);
      assert.ok(boundsMatch, `Scene "${sceneId}" must define walkable bounds`);
      const minX = Number(boundsMatch[1]);
      const maxX = Number(boundsMatch[2]);
      const minY = Number(boundsMatch[3]);
      const maxY = Number(boundsMatch[4]);
      assert.ok(
        minX < maxX && minY < maxY,
        `Scene "${sceneId}" bounds must be non-empty`,
      );

      for (const block of wpCoords.slice(sceneIdx * 4, sceneIdx * 4 + 4)) {
        const points = [...block[1].matchAll(/x:\s*(\d+),\s*y:\s*(\d+)/g)].map(
          (m) => ({ x: Number(m[1]), y: Number(m[2]) }),
        );
        assert.ok(
          points.length >= 3,
          "Each NPC must have at least 3 waypoints",
        );
        for (const pt of points) {
          assert.ok(
            pt.x >= minX && pt.x <= maxX && pt.y >= minY && pt.y <= maxY,
            `Scene "${sceneId}" waypoint (${pt.x}, ${pt.y}) must remain inside bounds [${minX}..${maxX}, ${minY}..${maxY}]`,
          );
        }
      }
    });

    // Binary WebP/PNG gitattributes rules
    assert.match(gitattributes, /public\/\*\*\/\*\.webp\s+-text/);
    assert.match(gitattributes, /public\/\*\*\/\*\.png\s+-text/);
  });
});
