import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { fileURLToPath } from "node:url";

const evalsPath = fileURLToPath(
  new URL("../pages/evals.astro", import.meta.url),
);
const atifPath = fileURLToPath(
  new URL(
    "../../public/data/evals/atif-smoke-0.131.0-next.0.json",
    import.meta.url,
  ),
);
const metaPath = fileURLToPath(
  new URL(
    "../../public/data/evals/atif-smoke-0.131.0-next.0.meta.json",
    import.meta.url,
  ),
);

test("evals page refuses invented scores and links public ATIF sample", async () => {
  const source = await readFile(evalsPath, "utf8");
  assert.match(source, /Public ATIF smoke sample/i);
  assert.match(source, /Harbor Index:\s*Not submitted/i);
  assert.match(source, /not<\/strong> in Harbor/i);
  assert.match(source, /Not authenticated/i);
  assert.match(source, /atif-smoke-0\.131\.0-next\.0\.json/);
  assert.match(source, /validate-harbor-atif\.py/);
  assert.match(source, /dc933be707feafbb9efcdf092cb8a0e391332617/);
  assert.match(source, /VEASEL_VERSION=0\.131\.0-next\.0/);
  assert.match(source, /terminal asciinema on \/demo\//i);
  assert.doesNotMatch(
    source,
    /leaderboard score|99%|solved all tasks|Index rank/i,
  );
});

test("evals page documents native veasel eval CLI, pass@k/pass^k, and agent-toolkit contract", async () => {
  const source = await readFile(evalsPath, "utf8");
  assert.match(source, /Native[\s\S]*veasel eval[\s\S]*CLI/i);
  assert.match(source, /veasel run --trace-file/);
  assert.match(source, /veasel eval inspect/);
  assert.match(source, /veasel eval grade/);
  assert.match(source, /veasel eval score/);
  assert.match(source, /--k 3 --min-pass-pow-k 0\.90/);
  assert.match(source, /pass@k/);
  assert.match(source, /1 - C\(n-c, k\)\/C\(n, k\)/);
  assert.match(source, /pass\^k/);
  assert.match(source, /\(c\/n\)\^k/);
  assert.match(source, /promote_pass_pow_k/);
  assert.match(source, /agent-toolkit\/eval-suite@1/);
  assert.match(source, /schemas\/eval-suite\.schema\.json/);
  assert.match(source, /skills\/quality\/evals\/SKILL\.md/);
  assert.match(source, /scripts\/eval-runner\.py/);
  assert.match(
    source,
    /https:\/\/github\.com\/veasel-labs\/veasel\/blob\/main\/docs\/evals\.md/,
  );
  assert.match(
    source,
    /https:\/\/github\.com\/ulises-jeremias\/agent-toolkit\/blob\/main\/docs\/EVALS\.md/,
  );
});

test("evals page reports honest 0/1 matched pair outcome for website#173", async () => {
  const source = await readFile(evalsPath, "utf8");
  assert.match(source, /Latest live matched pair \(honest 0\/1 outcome\)/);
  assert.match(source, /2026-11-29/);
  assert.match(source, /Bubblewrap/);
  assert.match(source, /BudgetProxy/);
  assert.match(source, /Veasel Code \(2026-11-29 run\)/);
  assert.match(source, /OpenCode v2\.4\.2/);
  assert.match(source, /muse-spark-1\.3-contributor/);
  assert.match(source, /32K\/4K/);
  assert.match(source, /veasel-labs\/website#173/);
  assert.match(source, /DocsLayout\.astro/);
  assert.match(source, /21\/21/);
  assert.match(source, /global\.css/);
  assert.match(source, /0\/1/);
  assert.match(
    source,
    /https:\/\/github\.com\/veasel-labs\/veasel\/blob\/main\/benchmarks\/QUALITY_SCOREBOARD\.md/,
  );
  assert.doesNotMatch(
    source,
    /passed the full.*website#173 oracle|1\/1 verified/i,
  );
});

test("public ATIF smoke sample is real ATIF-v1.8 with matching provenance", async () => {
  const raw = await readFile(atifPath);
  const traj = JSON.parse(raw.toString("utf8"));
  const meta = JSON.parse(await readFile(metaPath, "utf8"));
  assert.equal(traj.schema_version, "ATIF-v1.8");
  assert.equal(traj.agent.name, "Veasel Code");
  assert.equal(traj.agent.version, "0.131.0-next.0");
  assert.equal(traj.agent.model_name, "smoke-model");
  assert.deepEqual(
    traj.steps.map((step) => step.source),
    ["system", "user", "agent", "agent"],
  );
  assert.match(traj.steps[1].message, /^Inspect workspace/);
  assert.equal(traj.steps[2].tool_calls[0].function_name, "workspace_search");
  assert.match(
    traj.steps[2].observation.results[0].content,
    /workspace-search-sentinel/,
  );
  assert.equal(traj.steps[3].message, "Found workspace-search-sentinel");
  assert.equal(traj.extra.cost, "unavailable");
  assert.equal(traj.extra.redaction, "credentials");
  assert.doesNotMatch(
    raw.toString("utf8"),
    /veasel-openai-key|\/tmp\/veasel-atif/,
  );
  assert.match(meta.disclaimer, /not a Harbor Index trial/i);
  assert.equal(meta.veasel_version, "0.131.0-next.0");
  assert.equal(
    meta.veasel_source_commit,
    "97f9be87b0345b653809ce9dffd7dba517bd5374",
  );
  assert.equal(
    meta.source_binary_sha256,
    "e7a6cc5ec901edfc4a8569ffa99940dd348b7f9f799a38bfffb5e2eb2c28dd6a",
  );
  assert.equal(meta.sha256, createHash("sha256").update(raw).digest("hex"));
});
