import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, it } from "node:test";

const fixtureRaw = await readFile(
  new URL(
    "../../public/data/evals/atif-otlp-schema-fixture.json",
    import.meta.url,
  ),
  "utf8",
);
const fixture = JSON.parse(fixtureRaw);

const traceExplorerSource = await readFile(
  new URL("../components/TraceExplorer.astro", import.meta.url),
  "utf8",
);
const benchmarksSource = await readFile(
  new URL("../pages/benchmarks.astro", import.meta.url),
  "utf8",
);
const benchmarkChartsSource = await readFile(
  new URL("../components/BenchmarkCharts.astro", import.meta.url),
  "utf8",
);
const evalsSource = await readFile(
  new URL("../pages/evals.astro", import.meta.url),
  "utf8",
);

describe("ATIF-v1.8 / OTLP schema fixture contract", () => {
  it("declares verified-schema-fixture provenance and required Veasel spans", () => {
    assert.equal(fixture.fixture_status, "verified-schema-fixture");
    assert.equal(fixture.schema_version, "ATIF-v1.8");
    assert.equal(
      fixture.otlp_schema,
      "opentelemetry.proto.trace.v1.ResourceSpans",
    );
    assert.match(fixture.disclaimer, /not a live model capability score/i);
    assert.equal(fixture.summary.redaction, "credentials");

    const opNames = fixture.spans.map((span) => span.operation_name);
    assert.ok(opNames.includes("invoke_agent"));
    assert.ok(opNames.includes("chat"));
    assert.ok(opNames.includes("execute_tool"));
    assert.ok(opNames.includes("approval_gate"));

    const toolNames = fixture.spans
      .map((span) => span.attributes["gen_ai.tool.name"])
      .filter(Boolean);
    assert.ok(toolNames.includes("batch_read_tools"));
    assert.ok(toolNames.includes("workspace_diagnostics"));
    assert.ok(toolNames.includes("workspace_propose_file_edit"));
    assert.ok(toolNames.includes("workspace_propose_shell_command"));
    assert.doesNotMatch(fixtureRaw, /\bElectron\b/i);
  });
});

describe("TraceExplorer component and /benchmarks wiring", () => {
  it("supports keyboard-accessible OTLP/ATIF waterfall filtering and inspection", () => {
    assert.match(traceExplorerSource, /atif-otlp-schema-fixture\.json/);
    assert.match(traceExplorerSource, /atif-smoke-0\.131\.0-next\.0\.json/);
    assert.match(
      traceExplorerSource,
      /VERIFIED SCHEMA FIXTURE · ATIF-V1\.8 \/ OTLP/,
    );
    assert.match(traceExplorerSource, /from "\.\.\/data\/platform-data"/);
    assert.match(traceExplorerSource, /metricsSummary\.cliP50Ms/);
    assert.match(traceExplorerSource, /metricsSummary\.desktopFullMiB/);
    assert.match(traceExplorerSource, /metricsSummary\.desktopStrippedMiB/);
    assert.match(traceExplorerSource, /metricsSummary\.loopbackRttUs/);
    assert.match(traceExplorerSource, /metricsSummary\.cliRssMiB/);
    assert.doesNotMatch(
      traceExplorerSource,
      /2\.94 ms|4\.4 MB|95\.9 µs|14\.3 MB/,
    );
    assert.match(traceExplorerSource, /tabular-nums/);
    assert.match(traceExplorerSource, /role="tablist"/);
    assert.match(traceExplorerSource, /role="listbox"/);
    assert.match(traceExplorerSource, /role="option"/);
    assert.match(traceExplorerSource, /aria-live="polite"/);
    assert.match(traceExplorerSource, /ArrowDown/);
    assert.match(traceExplorerSource, /ArrowUp/);
    assert.match(traceExplorerSource, /ArrowRight/);
    assert.match(traceExplorerSource, /ArrowLeft/);
    assert.match(traceExplorerSource, /data-trace-filter=\{filter\.id\}/);
    assert.match(traceExplorerSource, /id:\s*"diagnostics"/);
    assert.match(traceExplorerSource, /id:\s*"gate"/);
    assert.match(traceExplorerSource, /data-trace-payload-mode="otlp"/);
    assert.match(traceExplorerSource, /data-trace-payload-mode="atif"/);
  });

  it("uses theme CSS variables instead of hardcoded dark/light background hexes", () => {
    assert.doesNotMatch(
      traceExplorerSource,
      /background:\s*#(?:0f141b|090c10|ffffff|f7faf8)/i,
    );
  });

  it("wires TraceExplorer and widescreen scoreboard into /benchmarks and links from / and /evals", () => {
    assert.match(benchmarksSource, /wrap-wide/);
    assert.match(benchmarksSource, /<TraceExplorer basePath=\{basePath\} \/>/);
    assert.match(benchmarksSource, /VERIFIED RUNTIME SCOREBOARD/);
    assert.match(benchmarkChartsSource, /\/benchmarks\/#trace-explorer/);
    assert.match(evalsSource, /\/benchmarks\/#trace-explorer/);
  });
});
