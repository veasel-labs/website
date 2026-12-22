import verifiedRelease from "./verified-release.json";
import cliReport from "../../public/data/benchmarks/cli-startup-linux-x64-2026-12-19.json";
import tuiReport from "../../public/data/benchmarks/tui-startup-linux-x64-2026-12-19.json";
import storeReport from "../../public/data/benchmarks/store-benchmark-linux-x64-2026-12-19.json";
import footprintReport from "../../public/data/benchmarks/footprint-and-6dim-linux-x64-2026-12-19.json";
import { resolveScreenshot } from "../scripts/screenshots.js";

export const GITHUB_REPO_URL = "https://github.com/veasel-labs/veasel";
export const ENTERPRISE_ADOPTION_URL =
  "https://github.com/veasel-labs/veasel/issues/new?template=enterprise-adoption.yml";
export const DISCORD_URL = "https://discord.gg/bR5VyATgka";
export const SPONSORS_URL = "https://github.com/sponsors/ulises-jeremias";
export const DISCUSSIONS_URL =
  "https://github.com/veasel-labs/veasel/discussions";

export interface AudienceProfile {
  id: "individuals" | "teams" | "homelabs";
  label: string;
  shortLabel: string;
  badge: string;
  tone: "emerald" | "amber" | "cyan";
  tagline: string;
  headline: string;
  summary: string;
  command: string;
  installHint: string;
  specs: Array<{ key: string; val: string }>;
  highlights: Array<{ label: string; detail: string }>;
  planes: Array<{
    plane: string;
    title: string;
    meta: string;
    status: string;
  }>;
  ctaLabel: string;
  ctaHref: string;
  docsHref: string;
}

export interface TopologyMode {
  id: "workstation" | "homelab" | "team" | "cloud";
  label: string;
  badge: string;
  tone: "emerald" | "cyan" | "amber";
  bind: string;
  auth: string;
  storage: string;
  sandbox: string;
  summary: string;
  command: string;
  nodes: Array<{
    name: string;
    role: string;
    detail: string;
    status: string;
  }>;
}

export interface BenchmarkDimension {
  id: string;
  dimension: string;
  veaselValue: string;
  baselineLabel: string;
  baselineValue: string;
  delta: string;
  tone: "emerald" | "cyan" | "amber";
  provenance: string;
}

export function getPlatformData(basePath: string) {
  const release = verifiedRelease.tag;
  const immutableRelease = verifiedRelease.immutable === true;
  const assets = verifiedRelease.assets as Record<string, string>;
  const desktopFallbackUrl = `${basePath}/downloads/#desktop-installers`;
  const desktopPlatforms = (verifiedRelease.desktop ?? {}) as Record<
    string,
    { assets?: string[] } | undefined
  >;

  const linuxAsset = desktopPlatforms.linux?.assets?.[0];
  const macosAsset = desktopPlatforms.macos?.assets?.[0];
  const windowsAsset = desktopPlatforms.windows?.assets?.[0];

  const downloads = {
    linux:
      immutableRelease && linuxAsset && assets[linuxAsset]
        ? assets[linuxAsset]
        : desktopFallbackUrl,
    macos:
      immutableRelease && macosAsset && assets[macosAsset]
        ? assets[macosAsset]
        : desktopFallbackUrl,
    windows:
      immutableRelease && windowsAsset && assets[windowsAsset]
        ? assets[windowsAsset]
        : desktopFallbackUrl,
    linuxArchive: assets["veasel-Linux.tar.gz"] ?? `${basePath}/downloads/`,
    windowsArchive: assets["veasel-Windows.zip"] ?? `${basePath}/downloads/`,
    all: `${basePath}/downloads/`,
  };

  const veaselCli =
    cliReport.operations.version.find((e) => e.id === "veasel-code") ??
    cliReport.operations.version[0];
  const cliP50Ms = Number(veaselCli.p50_ms.toFixed(2));
  const cliRssMiB = Number((veaselCli.rss_kb.p50_kb / 1024).toFixed(1));
  const tuiVersionMs = Number(tuiReport.cli.version.wall.medianMs.toFixed(1));
  const tuiPtyMs = Number(tuiReport.ptyConnectedMs.wall.medianMs.toFixed(1));
  const tuiRssMiB = Number(
    (tuiReport.cli.version.rssKb.medianKb / 1024).toFixed(1),
  );
  const desktopFullMiB =
    footprintReport.dimensions["2_full_app_binary_footprint"]
      .veasel_desktop_unstripped_mib;
  const desktopStrippedMiB =
    footprintReport.dimensions["2_full_app_binary_footprint"]
      .veasel_desktop_stripped_mib;
  const cliStrippedMiB =
    footprintReport.dimensions["1_minimal_binary_footprint"]
      .veasel_cli_stripped_mib;
  const serveIdleRssMiB =
    footprintReport.dimensions["5_startup_and_steady_state_memory"]
      .veasel_serve_idle.median_vm_rss_mib;
  const serveIdlePssMiB =
    footprintReport.dimensions["5_startup_and_steady_state_memory"]
      .veasel_serve_idle.median_pss_mib;
  const sqliteSessionsSec = storeReport.sessions_per_second.p50;
  const loopbackRttMs =
    footprintReport.dimensions["6_workload_performance"]
      .health_http_loopback_rtt.p50_ms;
  const loopbackRttUs = Math.round(loopbackRttMs * 1000);
  const triageIsolatedMs = Number(
    footprintReport.dimensions[
      "6_workload_performance"
    ].veasel_triage_skip_cli_probes_isolated.wall.p50_ms.toFixed(2),
  );
  const triageDefaultDbMs = Number(
    footprintReport.dimensions[
      "6_workload_performance"
    ].veasel_triage_skip_cli_probes_default_db.wall.p50_ms.toFixed(2),
  );
  const triageLiveProbesS = Number(
    (
      footprintReport.dimensions["6_workload_performance"]
        .veasel_triage_live_cli_probes.wall.p50_ms / 1000
    ).toFixed(2),
  );

  const metricsSummary = {
    cliP50Ms,
    cliRssMiB,
    tuiVersionMs,
    tuiPtyMs,
    tuiRssMiB,
    desktopFullMiB,
    desktopStrippedMiB,
    cliStrippedMiB,
    serveIdleRssMiB,
    serveIdlePssMiB,
    sqliteSessionsSec,
    loopbackRttMs,
    loopbackRttUs,
    triageIsolatedMs,
    triageDefaultDbMs,
    triageLiveProbesS,
    vulpiPinCommit: footprintReport.vulpi_provenance.ci_pinned_commit.slice(
      0,
      8,
    ),
    vulpiPinTag: footprintReport.vulpi_provenance.ci_pinned_tag,
  };

  const shots = {
    focusSession: resolveScreenshot("desktop-focus-session", basePath),
    focusSplitDiff: resolveScreenshot("desktop-focus-split-diff", basePath),
    focusDaylight: resolveScreenshot("desktop-focus-daylight", basePath),
    focusAuto: resolveScreenshot("desktop-focus-auto", basePath),
    focusWorkGroup: resolveScreenshot("desktop-focus-work-group", basePath),
    opsBoard: resolveScreenshot("desktop-ops-board", basePath),
    missionControl: resolveScreenshot("desktop-mission-control", basePath),
    autopilots: resolveScreenshot("desktop-autopilots", basePath),
    assistant: resolveScreenshot("desktop-assistant", basePath),
    projectWorkbench: resolveScreenshot("desktop-project-workbench", basePath),
    projects: resolveScreenshot("desktop-projects", basePath),
    codeIde: resolveScreenshot("desktop-code", basePath),
    commandPalette: resolveScreenshot("desktop-command-palette", basePath),
    creative: resolveScreenshot("desktop-project-creative", basePath),
    social: resolveScreenshot("desktop-project-social", basePath),
    studios: resolveScreenshot("desktop-studios", basePath),
    people: resolveScreenshot("desktop-people", basePath),
    providers: resolveScreenshot("desktop-providers", basePath),
    sharingNodes: resolveScreenshot("desktop-sharing-nodes", basePath),
    tuiObsidian: resolveScreenshot("tui-obsidian", basePath),
    worldObsidian: resolveScreenshot("desktop-world-obsidian", basePath),
    worldCreative: resolveScreenshot("desktop-world-creative", basePath),
  };

  const audiences: AudienceProfile[] = [
    {
      id: "individuals",
      label: "Individual Builders",
      shortLabel: "Individuals",
      badge: "127.0.0.1 LOOPBACK",
      tone: "emerald",
      tagline: "Zero Docker · Local loopback",
      headline: "Local-first workbench with zero cloud ceremony",
      summary: `Run Focus Studio 3.0, CoW Rope Code IDE, and SolidJS + OpenTUI directly on 127.0.0.1 loopback. Bring your own API keys or local CLIs, run veasel triage in ${triageIsolatedMs} ms (--skip-cli-probes isolated DB; ${triageDefaultDbMs} ms default DB; ${triageLiveProbesS} s with live CLI probes), and isolate every turn inside a 3-OS kernel sandbox.`,
      command:
        "veasel triage\nveasel\n# Inside Focus or TUI:\n/connect   # Claude Code, Codex, Antigravity (agy), Muse Code, OpenCode, Ollama",
      installHint: `${desktopFullMiB} MiB Desktop · ${cliP50Ms} ms CLI p50`,
      specs: [
        { key: "Topology", val: "127.0.0.1 loopback daemon + SQLite WAL" },
        {
          key: "Workspaces",
          val: "Auto context + Shift-click worktree fan-out",
        },
        { key: "Isolation", val: "Bubblewrap / Seatbelt / AppContainer+Job" },
      ],
      highlights: [
        {
          label: "Focus Studio 3.0",
          detail:
            "Auto working context, mid-thread provider switching, ArrowUp recall, >=32 KiB paste attachments, and Shift-click multi-model worktree fan-out.",
        },
        {
          label: "CoW Rope Code IDE",
          detail:
            "Full-repo search (Aa / ab / .*), Explorer file CRUD, ImagePreview, default-preview Markdown, LSP diagnostics, and one-click Git Push + PR.",
        },
        {
          label: "5 Curated Desktop Themes",
          detail:
            "Daylight (Meadow), Obsidian (Dusk), Grove, Ember, and Iris, synced to Terminal DEC Mode 2031.",
        },
        {
          label: "veasel triage & Evals",
          detail:
            "Inspect local binary readiness, sandbox availability, and sanitized ATIF-v1.8 trajectories in milliseconds.",
        },
      ],
      planes: [
        {
          plane: "PLANE 01 · CLIENT",
          title: `Vulpi ${desktopFullMiB} MiB / OpenTUI`,
          meta: "Focus 3.0 · CoW Code IDE · 5 themes",
          status: "ACTIVE",
        },
        {
          plane: "PLANE 02 · DAEMON",
          title: "V 0.5.3 Loopback Core",
          meta: `127.0.0.1:4097 · ${sqliteSessionsSec.toLocaleString("en-US")} sess/s WAL`,
          status: "LOCAL",
        },
        {
          plane: "PLANE 03 · SANDBOX",
          title: "3-OS Kernel Containment",
          meta: "Bubblewrap / Seatbelt / AppContainer",
          status: "REQUIRE",
        },
        {
          plane: "PLANE 04 · MODELS",
          title: "BYO CLIs & Local Keys",
          meta: "Claude · Codex · Antigravity · Muse · OpenCode · Ollama",
          status: "EXPLICIT",
        },
      ],
      ctaLabel: "Download Vulpi Desktop",
      ctaHref: downloads.linux,
      docsHref: `${basePath}/docs/quickstart/`,
    },
    {
      id: "teams",
      label: "Teams & Enterprises",
      shortLabel: "Teams & Enterprise",
      badge: "SELF-HOSTED FLEET",
      tone: "amber",
      tagline: "5-tier RBAC · Magic-Code · OIDC",
      headline: "Coordinate fleets, boards, and runner nodes from one binary",
      summary:
        "Flip the exact same V + SQLite WAL binary into multi-user mode with veasel serve --self-hosted. Zero PostgreSQL or Redis sidecars, plus 4-layout Ops Kanban, Person org charts, portable veasel.company.json blueprints, live governance circuit breakers, and native HMAC webhooks.",
      command:
        "veasel triage --json\nveasel serve --self-hosted --public-url https://veasel.example.com\nveasel node register --name build-01 && veasel node autostart enable",
      installHint: "Zero Postgres/Redis · Caddy SSE + Helm + ArgoCD",
      specs: [
        {
          key: "Auth & Secrets",
          val: "6-digit Magic-Code, HS256/ES256 OIDC, AES-256-GCM",
        },
        {
          key: "Governance & Org",
          val: "Person org chart + veasel.company.json + live breakers",
        },
        {
          key: "Execution",
          val: "24-agent DAG swarms + Remote Runner Nodes",
        },
      ],
      highlights: [
        {
          label: "Mission Control 2.0 & 24-Agent Swarms",
          detail:
            "Board, List, Table, and Timeline Ops layouts, Saved Views, QA rejection loops, crash recovery, DAG subtree holds, and 4-mode active-run steering.",
        },
        {
          label: "Live Breakers, Webhooks & Bot Gateways",
          detail:
            "Org/team/person monthly and 24h budget breakers, in-process cron scheduler with lease reclamation, GitHub/Linear/Slack HMAC webhooks, and Ask-gated local bot gateways.",
        },
        {
          label: "Org Charts & Portable Company Blueprints",
          detail:
            "Unified Person reporting tree (reports_to escalation chains), secret-scrubbed veasel.company.json blueprints, 6-digit Magic-Code, and HS256/ES256 OIDC.",
        },
        {
          label: "Helm, GitOps & OpenTofu AWS",
          detail:
            "ArgoCD/Flux manifests, OpenTofu AWS single-writer EBS+S3 backup module, OTel/Prometheus/Grafana observability, and AES-256-GCM secrets.",
        },
      ],
      planes: [
        {
          plane: "PLANE 01 · INGRESS",
          title: "Caddy TLS / K8s GitOps",
          meta: "flush_interval -1 · HS256/ES256 OIDC",
          status: "TLS 1.3",
        },
        {
          plane: "PLANE 02 · CONTROL",
          title: "Mission Control 2.0",
          meta: "4-layout Ops · Autopilots · 5-tier RBAC",
          status: "1x WRITER",
        },
        {
          plane: "PLANE 03 · SECRETS",
          title: "AES-256-GCM + Magic-Code",
          meta: "PKCE --remote · Sealed org credentials",
          status: "SEALED",
        },
        {
          plane: "PLANE 04 · RUNNERS",
          title: "Remote Runner Fleet",
          meta: "veasel node autostart · bwrap sandbox",
          status: "LEASED",
        },
      ],
      ctaLabel: "Self-Hosted Guide",
      ctaHref: `${basePath}/docs/self-hosted/`,
      docsHref: `${basePath}/docs/self-hosted/`,
    },
    {
      id: "homelabs",
      label: "Home Labs",
      shortLabel: "Home Labs",
      badge: "LAN · TAILSCALE · NAS",
      tone: "cyan",
      tagline: `${serveIdleRssMiB} MiB RSS · Tailscale · Ollama`,
      headline:
        "Low-footprint single binary for Proxmox, Raspberry Pi, and home GPUs",
      summary:
        "Keep an always-on agent daemon running on spare mini-PCs, CasaOS, Unraid, TrueNAS, or Proxmox LXCs with zero Postgres RAM tax. Pair Ollama or llama.cpp endpoints over Tailscale or LAN HTTPS and bridge laptops to home GPU nodes.",
      command:
        "veasel triage\nVEASEL_PUBLIC_URL=https://veasel.tailnet.ts.net veasel serve --self-hosted\nveasel auth login --server https://veasel.tailnet.ts.net --remote",
      installHint: `${serveIdlePssMiB} MiB server PSS · Zero sidecar DBs`,
      specs: [
        {
          key: "Footprint",
          val: `${serveIdleRssMiB} MiB idle RSS + single SQLite WAL`,
        },
        {
          key: "Networking",
          val: "Tailscale Serve / LAN Caddy TLS + CasaOS/Proxmox",
        },
        {
          key: "Local Models",
          val: "Ollama, vLLM, and llama.cpp / llama.v endpoints",
        },
      ],
      highlights: [
        {
          label: "Tailscale & LAN HTTPS Presets",
          detail:
            "Zero open router ports using Tailscale Serve sidecar or local Caddy HTTPS with unbuffered SSE and P-256 mobile PWA triage.",
        },
        {
          label: "Proxmox, CasaOS & Mini-PC Ready",
          detail:
            "Runs on a single 18.7 MiB server+web footprint without Postgres or Redis containers eating precious homelab RAM.",
        },
        {
          label: "Home GPU Runner Nodes",
          detail:
            "Link a quiet NAS control server to a workstation GPU box via veasel node run for Ollama/llama.cpp turns and sandboxed builds.",
        },
        {
          label: "Hot WAL Snapshots & Triage",
          detail:
            "Scheduled sqlite3 .backup + PRAGMA integrity_check paired with veasel triage self-diagnostics and zero cloud telemetry.",
        },
      ],
      planes: [
        {
          plane: "PLANE 01 · MESH",
          title: "Tailscale / LAN Caddy",
          meta: "Zero inbound firewall ports · PWA triage",
          status: "PRIVATE",
        },
        {
          plane: "PLANE 02 · SERVER",
          title: "Single Static V Binary",
          meta: `Proxmox / CasaOS · ${serveIdleRssMiB} MiB idle RSS`,
          status: "WAL ACTIVE",
        },
        {
          plane: "PLANE 03 · GPU NODE",
          title: "Ollama / llama.v Box",
          meta: "veasel node run on local workstation",
          status: "LOCAL AI",
        },
        {
          plane: "PLANE 04 · EVALS",
          title: "ATIF-v1.8 + Redaction",
          meta: "pass@k / pass^k · zero cloud telemetry",
          status: "MIT",
        },
      ],
      ctaLabel: "Explore Home Lab Topology",
      ctaHref: "#topology-explorer",
      docsHref: `${basePath}/docs/self-hosted/#homelab`,
    },
  ];

  const topologies: TopologyMode[] = [
    {
      id: "workstation",
      label: "Workstation (Loopback)",
      badge: "LOCAL DEFAULT",
      tone: "emerald",
      bind: "127.0.0.1:4097",
      auth: "Local bearer token + OS keychain",
      storage: "SQLite WAL (veasel.sqlite3)",
      sandbox: "Bubblewrap / Seatbelt / AppContainer",
      summary:
        "Zero external ports and zero containers. Vulpi Desktop and OpenTUI share one local V daemon over loopback HTTP and resumable SSE.",
      command: "veasel serve   # bound strictly to 127.0.0.1",
      nodes: [
        {
          name: "Vulpi / OpenTUI",
          role: "Client Surface",
          detail: `${desktopFullMiB} MiB native shell or ${tuiVersionMs} ms TUI`,
          status: "CONNECTED",
        },
        {
          name: "V 0.5.3 Core",
          role: "Loopback Daemon",
          detail: `Resumable SSE EventBus · ${loopbackRttMs} ms RTT`,
          status: "127.0.0.1",
        },
        {
          name: "3-OS Sandbox",
          role: "Tool Boundary",
          detail: "VEASEL_SHELL_SANDBOX=require",
          status: "FAIL-CLOSED",
        },
        {
          name: "BYO AI Plane",
          role: "Model / CLI",
          detail: "Local CLIs, API keys, or Ollama",
          status: "EXPLICIT",
        },
      ],
    },
    {
      id: "homelab",
      label: "Home Lab (Tailscale / CasaOS)",
      badge: "LOW FOOTPRINT",
      tone: "cyan",
      bind: "127.0.0.1:4097 -> Tailscale / LAN Caddy",
      auth: "6-digit Magic-Code + PKCE --remote",
      storage: "Single SQLite WAL + sqlite3 .backup",
      sandbox: "Host bwrap + GPU node runner",
      summary:
        "Run Veasel on a Proxmox LXC, CasaOS box, Raspberry Pi, or NAS without Postgres or Redis overhead. Connect from any laptop via PKCE CLI pairing or mobile PWA.",
      command:
        "docker compose -f deploy/homelab/docker-compose.tailscale.yml up -d",
      nodes: [
        {
          name: "Laptop / PWA",
          role: "Remote Client",
          detail: "PKCE --remote + P-256 ECDH mobile",
          status: "PAIRED",
        },
        {
          name: "Tailscale / LAN Caddy",
          role: "Private Ingress",
          detail: "flush_interval -1 for live SSE",
          status: "TLS OK",
        },
        {
          name: "Home Server",
          role: "Proxmox / CasaOS",
          detail: `Single V binary · ${serveIdleRssMiB} MiB idle RSS`,
          status: "WAL ACTIVE",
        },
        {
          name: "GPU Box Node",
          role: "veasel node run",
          detail: "Ollama / llama.cpp + sandboxed builds",
          status: "LEASE READY",
        },
      ],
    },
    {
      id: "team",
      label: "Team Server (Caddy + Nodes)",
      badge: "SELF-HOSTED",
      tone: "amber",
      bind: "127.0.0.1:4097 -> Caddy TLS",
      auth: "OIDC (HS256/ES256) + 5-tier RBAC",
      storage: "SQLite WAL + AES-256-GCM secrets",
      sandbox: "Runner node bwrap + MCP require",
      summary:
        "Shared Ops Kanban boards, unified cron/CI/HMAC Autopilots, and project-scoped secrets served behind Caddy TLS with dedicated Runner Nodes.",
      command:
        "docker compose -f docker-compose.yml -f docker-compose.caddy.yml up -d",
      nodes: [
        {
          name: "Team Engineers",
          role: "Desktop / Web / CLI",
          detail: "OIDC + 5-tier org/project RBAC",
          status: "AUTHENTICATED",
        },
        {
          name: "Caddy Edge",
          role: "HTTPS Proxy",
          detail: "Zero-buffer SSE /v1/events stream",
          status: "TLS 1.3",
        },
        {
          name: "Veasel Control",
          role: "Ops + Autopilots",
          detail: "Board/List/Table/Timeline + CI hooks",
          status: "SINGLE WRITER",
        },
        {
          name: "Runner Fleet",
          role: "systemd / LaunchAgent",
          detail: "veasel node autostart workers",
          status: "SANDBOXED",
        },
      ],
    },
    {
      id: "cloud",
      label: "Cloud / K8s (Helm + GitOps + OpenTofu)",
      badge: "ENTERPRISE",
      tone: "cyan",
      bind: "Ingress / ALB -> Pod :4097",
      auth: "Trusted Proxy / OIDC + VEASEL_MASTER_KEY",
      storage: "ReadWriteOnce PVC + S3 WAL CronJob",
      sandbox: "Isolated runner pods + OTel/Grafana",
      summary:
        "Deploy deterministically via Helm, ArgoCD/Flux GitOps, or the OpenTofu AWS single-server module (enforcing replicas: 1 and Recreate for SQLite WAL safety) with OTel/Prometheus/Grafana.",
      command:
        "helm upgrade --install veasel ./deploy/helm/veasel -f deploy/observability/values.yaml",
      nodes: [
        {
          name: "NGINX / ALB / GitOps",
          role: "ArgoCD / Flux",
          detail: "proxy-buffering: off on /v1/events",
          status: "SYNCED",
        },
        {
          name: "Server Pod (1x)",
          role: "Recreate + RWO PVC",
          detail: "ACID SQLite WAL + S3 backup CronJob",
          status: "LOCKED 1x",
        },
        {
          name: "Runner / OpenTofu",
          role: "AWS / K8s Workers",
          detail: "Ephemeral build & eval sandboxes",
          status: "SCALABLE",
        },
        {
          name: "OTel + Grafana",
          role: "Observability",
          detail: "Prometheus scrape + ATIF-v1.8 spans",
          status: "EXPORTING",
        },
      ],
    },
  ];

  const byoClis = [
    { name: "Claude Code", status: "verified", protocol: "claude stream-json" },
    { name: "OpenAI Codex", status: "verified", protocol: "codex app-server" },
    {
      name: "Antigravity CLI (agy)",
      status: "verified",
      protocol: "agy ACP (Gemini 4+)",
    },
    { name: "Muse Code", status: "verified", protocol: "muse ACP" },
    { name: "OpenCode", status: "verified", protocol: "opencode ACP" },
    {
      name: "Cursor Agent",
      status: "verified",
      protocol: "cursor-agent stream-json",
    },
    {
      name: "GitHub Copilot CLI",
      status: "verified",
      protocol: "copilot ACP",
    },
    {
      name: "Pi / Goose / Aider / Qwen Code",
      status: "experimental",
      protocol: "wired session harnesses",
    },
    {
      name: "Amp / Cline / Crush / Factory Droid / Kiro / Mistral Vibe / Warp / Windsurf / ZCode",
      status: "blocked",
      protocol: "detected on PATH (fail-closed contract)",
    },
  ];

  const benchmarks: BenchmarkDimension[] = [
    {
      id: "minimal-bin",
      dimension: "01. Minimal binary footprint",
      veaselValue: `${cliStrippedMiB} MiB CLI`,
      baselineLabel: "Vulpi minimal ref (v0.15.0)",
      baselineValue: "3.13 MB (2.82 MB stripped)",
      delta: "Single V ELF",
      tone: "emerald",
      provenance:
        "Stripped V 0.5.3 CLI vs upstream vulpi-headless-minimal reference",
    },
    {
      id: "full-bin",
      dimension: "02. Full app binary footprint",
      veaselValue: `${desktopFullMiB} MiB (${desktopStrippedMiB} stripped)`,
      baselineLabel: "Chromium-shell IDE",
      baselineValue: "187.2 MB",
      delta: "29x smaller",
      tone: "cyan",
      provenance: `veasel-desktop (Vulpi ${metricsSummary.vulpiPinTag} @ ${metricsSummary.vulpiPinCommit} + libghostty-vt + 311 assets)`,
    },
    {
      id: "installer",
      dimension: "03. Installer & archive sizes",
      veaselValue: "8.56 - 13.45 MiB",
      baselineLabel: "CLI + TUI tarballs",
      baselineValue: "49.72 MiB Linux tar.gz",
      delta: "SHA256SUMS",
      tone: "amber",
      provenance:
        "AppImage 13.45 MiB · deb 11.07 MiB · dmg 8.56 MiB · exe 10.07 MiB",
    },
    {
      id: "installed-disk",
      dimension: "04. Installed disk footprint",
      veaselValue: "21.99 MiB (CLI + Desktop)",
      baselineLabel: "Self-hosted + web dist",
      baselineValue: "18.70 MiB",
      delta: "0 sidecars",
      tone: "emerald",
      provenance:
        "Single SQLite WAL store; zero Postgres, Redis, or Chromium runtime",
    },
    {
      id: "memory",
      dimension: "05. Startup & idle memory",
      veaselValue: `${cliP50Ms} ms · ${cliRssMiB} MiB RSS`,
      baselineLabel: "veasel serve idle / OpenTUI",
      baselineValue: `${serveIdleRssMiB} MiB RSS · ${tuiVersionMs} ms TUI`,
      delta: "30 samples p50",
      tone: "cyan",
      provenance:
        "cli-startup-linux-x64-2026-12-19.json & /proc/<pid>/smaps_rollup",
    },
    {
      id: "workload",
      dimension: "06. Workload & store performance",
      veaselValue: `${sqliteSessionsSec.toLocaleString("en-US")} sess/s`,
      baselineLabel: "Loopback RTT / triage",
      baselineValue: `${loopbackRttMs} ms · ${triageIsolatedMs} ms`,
      delta: "ATIF-v1.8",
      tone: "amber",
      provenance:
        "store-benchmark-linux-x64-2026-12-19.json (500 SQLite WAL ops p50)",
    },
  ];

  const community = {
    github: GITHUB_REPO_URL,
    discord: DISCORD_URL,
    sponsors: SPONSORS_URL,
    discussions: DISCUSSIONS_URL,
    enterpriseAdoption: ENTERPRISE_ADOPTION_URL,
  };

  return {
    release,
    immutableRelease,
    downloads,
    metricsSummary,
    shots,
    audiences,
    topologies,
    byoClis,
    benchmarks,
    community,
  };
}
