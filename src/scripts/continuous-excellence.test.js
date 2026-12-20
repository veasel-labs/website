import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");

async function readDoc(relativePath) {
  return readFile(path.join(root, relativePath), "utf8");
}

describe("Continuous Excellence invariants", () => {
  it("competitor comparisons cite direct upstream GitHub URLs and pinned versions/tags", async () => {
    const compare = await readDoc("src/pages/compare.astro");
    const enterprise = await readDoc("src/pages/enterprise.astro");

    assert.match(
      compare,
      /https:\/\/github\.com\/stablyai\/orca\/tree\/96ed773b/,
    );
    assert.match(compare, /v1\.4\.315/);
    assert.match(compare, /96ed773b/);

    assert.match(
      compare,
      /https:\/\/github\.com\/paperclipai\/paperclip\/tree\/7433fcca/,
    );
    assert.match(compare, /v2026\.1214\.0/);
    assert.match(compare, /7433fcca/);

    assert.match(
      compare,
      /https:\/\/github\.com\/paperclipai\/companies\/tree\/514503bf/,
    );
    assert.match(compare, /514503bf/);

    assert.match(compare, /https:\/\/github\.com\/pingdotgg\/t3code/);
    assert.match(compare, /v0\.1\.17/);

    assert.match(compare, /https:\/\/github\.com\/HarnessMD\/munder-difflin/);
    assert.match(compare, /0\.6\.0/);
    assert.match(compare, /v0\.5\.5/);

    assert.match(compare, /https:\/\/github\.com\/multica-ai\/multica/);
    assert.match(compare, /v0\.17\.0/);

    assert.match(enterprise, /veasel\.company\.json/);
    assert.match(enterprise, /reports_to/);
    assert.match(enterprise, /Governance circuit breakers/i);
    assert.match(enterprise, /HMAC webhooks/i);
    assert.match(enterprise, /Ask<\/code> mode|locked to Ask mode/i);
  });

  it("keeps TraceExplorer, studio-stage, and platform-data synchronized to 2026-12-19 benchmarks", async () => {
    const traceExplorer = await readDoc("src/components/TraceExplorer.astro");
    const studioStage = await readDoc("src/scripts/studio-stage.js");
    const platformData = await readDoc("src/data/platform-data.ts");

    const staleValues = /2\.94 ms|4\.4 MB|95\.9 µs|14\.3 MB/;
    assert.doesNotMatch(
      traceExplorer,
      staleValues,
      "TraceExplorer.astro regressed to stale Oct 2026 values",
    );
    assert.doesNotMatch(
      studioStage,
      staleValues,
      "studio-stage.js regressed to stale Oct 2026 values",
    );

    const requiredReports = [
      "cli-startup-linux-x64-2026-12-19.json",
      "tui-startup-linux-x64-2026-12-19.json",
      "store-benchmark-linux-x64-2026-12-19.json",
      "footprint-and-6dim-linux-x64-2026-12-19.json",
    ];
    for (const report of requiredReports) {
      assert.ok(
        platformData.includes(report),
        `platform-data.ts must read ${report}`,
      );
    }

    assert.match(platformData, /veasel triage/);
    assert.match(platformData, /--skip-cli-probes/);
    assert.match(platformData, /triageIsolatedMs/);
    assert.match(platformData, /triageDefaultDbMs/);
    assert.match(platformData, /triageLiveProbesS/);
  });

  it("deployment primitives deep-link veasel-self-hosted files, verify status labels, and enforce SQLite single-writer invariant", async () => {
    const deploy = await readDoc("src/pages/deploy.astro");

    assert.match(
      deploy,
      /https:\/\/github\.com\/veasel-labs\/veasel-self-hosted/,
    );
    const requiredDeepLinks = [
      "deploy/helm/veasel/",
      "deploy/opentofu/aws/",
      "deploy/gitops/",
      "deploy/homelab/",
      "deploy/observability/",
      "scripts/backup-restore.sh",
    ];
    for (const relPath of requiredDeepLinks) {
      assert.ok(
        deploy.includes(relPath),
        `deploy.astro must deep-link ${relPath}`,
      );
    }

    assert.match(deploy, /Verified in CI/);
    assert.match(deploy, /Community \/ Source-tested/);

    assert.match(deploy, /single-writer/i);
    assert.match(deploy, /replicas:\s*1/);
    assert.match(deploy, /strategy\.type:\s*Recreate/);
    assert.match(deploy, /ReadWriteOnce/);
  });

  it("wires enterprise adoption and community journeys across SiteLayout, enterprise, deploy, and platform-data", async () => {
    const files = [
      "src/layouts/SiteLayout.astro",
      "src/pages/enterprise.astro",
      "src/pages/deploy.astro",
      "src/data/platform-data.ts",
    ];
    const requiredLinks = [
      "enterprise-adoption.yml",
      "discord.gg/bR5VyATgka",
      "github.com/sponsors/ulises-jeremias",
      "veasel-labs/veasel/discussions",
    ];

    for (const file of files) {
      const content = await readDoc(file);
      for (const link of requiredLinks) {
        assert.ok(
          content.includes(link),
          `${file} must wire community/enterprise link "${link}"`,
        );
      }
    }
  });

  it("clarifies 100% free MIT open-source cost model, zero paid tiers, and local models across homepage, audiences, and OG card", async () => {
    const index = await readDoc("src/pages/index.astro");
    const enterprise = await readDoc("src/pages/enterprise.astro");
    const individuals = await readDoc("src/pages/individuals.astro");
    const homelab = await readDoc("src/pages/homelab.astro");
    const layout = await readDoc("src/layouts/SiteLayout.astro");
    const ogSvg = await readDoc("public/og-card.svg");

    assert.match(index, /Veasel: Free, Open-Source Agentic Platform \(MIT\)/);
    assert.match(index, /MIT open source/i);
    assert.match(index, /No Paid Tiers/i);
    assert.match(index, /seat licenses/i);
    assert.match(index, /local models/i);
    assert.match(index, /\$0/);

    assert.match(enterprise, /100% MIT open source/i);
    assert.match(enterprise, /zero per-seat fees/i);
    assert.match(enterprise, /commercial license tiers/i);
    assert.match(enterprise, /local models/i);
    assert.match(enterprise, /\$0/);

    assert.match(individuals, /MIT open source/i);
    assert.match(individuals, /\$0 API cost/i);
    assert.match(homelab, /MIT open source/i);
    assert.match(homelab, /\$0 API cost/i);

    assert.match(layout, /og-card\.png\?v=5/);
    assert.match(ogSvg, /6\.46 MIB/i);
    assert.match(ogSvg, /100% FREE · MIT OPEN SOURCE/);
    assert.doesNotMatch(ogSvg, /4\.4 MB|FAIL-CLOSED/);
  });
});
