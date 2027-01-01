#!/usr/bin/env node
/**
 * Build-time llmstxt.org v2.1 generator for veasel-labs/website.
 * Converts built Astro HTML pages under dist/ into clean Markdown mirrors,
 * /llms.txt, and /llms-full.txt so agent context never drifts from live pages.
 */
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");

export function resolveSiteConfig(env = process.env) {
  const isVercel = env.VERCEL === "1";
  const siteOrigin = isVercel
    ? "https://www.veasel.dev"
    : "https://veasel-labs.github.io";
  const basePath = isVercel ? "" : "/website";
  const siteUrl = `${siteOrigin}${basePath}`;
  return { isVercel, siteOrigin, basePath, siteUrl };
}

export const SITE_URL = resolveSiteConfig().siteUrl;

export const LLMS_SECTIONS = [
  {
    heading: "Overview & Product",
    pages: [
      {
        route: "/",
        md: "index.md",
        title: "Veasel Overview",
        desc: "100% free and MIT open-source agentic platform across Desktop, Terminal, and self-hosted servers with your own AI providers or local models",
      },
      {
        route: "/try/",
        md: "try.md",
        title: "Try Veasel (2 min)",
        desc: "OS-matched installers, no account required, and a quickstart path to running Veasel Desktop powered by Vulpi",
      },
      {
        route: "/downloads/",
        md: "downloads.md",
        title: "Downloads",
        desc: "Verified installers and archives for Linux, macOS, and Windows with SHA256SUMS, Homebrew casks, and Arch AUR packages",
      },
      {
        route: "/compare/",
        md: "compare.md",
        title: "Compare Veasel",
        desc: "Source-verified comparison of Veasel against leading agentic platforms across licensing, telemetry, sandboxing, footprint, and self-hosting",
      },
      {
        route: "/demo/",
        md: "demo.md",
        title: "Interactive Demo",
        desc: "Authentic Veasel Code terminal recording, Desktop visual tour, and guided walkthrough with zero synthetic model calls",
      },
    ],
  },
  {
    heading: "Solutions",
    pages: [
      {
        route: "/individuals/",
        md: "individuals.md",
        title: "Individuals",
        desc: "Solo developer and creative workstation platform with Focus Studio, SolidJS + OpenTUI terminal, native Code IDE, and BYO AI on loopback",
      },
      {
        route: "/enterprise/",
        md: "enterprise.md",
        title: "Teams & Enterprise",
        desc: "MIT open-source self-hosted multi-user platform with zero per-seat fees, org charts, veasel.company.json blueprints, 5-tier RBAC, OIDC, and runner nodes",
      },
      {
        route: "/homelab/",
        md: "homelab.md",
        title: "Home Labs",
        desc: "Always-on low-footprint self-hosted AI studio for mini-PCs, Proxmox LXCs, CasaOS, Raspberry Pi, Tailscale Serve, and local Ollama GPUs",
      },
      {
        route: "/deploy/",
        md: "deploy.md",
        title: "Deploy Hub",
        desc: "Deployment catalog covering Native Desktop & CLI, Docker Compose & Caddy, Kubernetes Helm, OpenTofu AWS, ArgoCD & Flux GitOps, Home Lab, and Observability",
      },
    ],
  },
  {
    heading: "Performance & Evals",
    pages: [
      {
        route: "/benchmarks/",
        md: "benchmarks.md",
        title: "Benchmarks",
        desc: "Reproducible CLI/TUI startup, SQLite store, and binary footprint scoreboard, methodology, and interactive OTLP/ATIF-v1.8 trace explorer",
      },
      {
        route: "/evals/",
        md: "evals.md",
        title: "Evals",
        desc: "ATIF trajectory validation, Harbor smoke coverage, and transparent evaluation status without invented scores",
      },
    ],
  },
  {
    heading: "Documentation: Start",
    pages: [
      {
        route: "/docs/",
        md: "docs/index.md",
        title: "Docs Overview",
        desc: "Field guide index for adopting Veasel across Desktop, Terminal, CLI, MCP, sandboxes, and the loopback HTTP API",
      },
      {
        route: "/docs/desktop/",
        md: "docs/desktop.md",
        title: "Veasel Desktop",
        desc: "Install Veasel Desktop powered by Vulpi on Linux, macOS, or Windows and start a local coding session in Focus",
      },
      {
        route: "/docs/install/",
        md: "docs/install.md",
        title: "Install Veasel",
        desc: "Install Veasel Desktop, CLI, and Terminal / OpenTUI, or deploy Veasel Self-Hosted with Docker and Helm",
      },
      {
        route: "/docs/quickstart/",
        md: "docs/quickstart.md",
        title: "Quickstart",
        desc: "Connect a provider, review your first split word-diff, and move seamlessly between Desktop, Terminal / OpenTUI, and CLI",
      },
      {
        route: "/docs/tui/",
        md: "docs/tui.md",
        title: "Terminal UI (OpenTUI)",
        desc: "SolidJS + OpenTUI terminal client with mint chrome, Compose mode, Ctrl+P command palette, inline reviews, and / @ $ autocomplete",
      },
    ],
  },
  {
    heading: "Documentation: Work",
    pages: [
      {
        route: "/docs/providers/",
        md: "docs/providers.md",
        title: "AI Providers",
        desc: "OpenAI-compatible, Anthropic, Gemini, Meta, and local Ollama presets behind one local session workflow",
      },
      {
        route: "/docs/skills/",
        md: "docs/skills.md",
        title: "Skills & Plugins",
        desc: "Universal SKILL.md discovery, model-catalog trust, one-shot invoke, and local Agent Plugins in Veasel Code",
      },
      {
        route: "/docs/mcp/",
        md: "docs/mcp.md",
        title: "MCP Servers",
        desc: "Configured Model Context Protocol servers, credentials, OAuth PKCE with refresh, per-session trust, per-call approval, and stdio sandboxing",
      },
      {
        route: "/docs/plugins/",
        md: "docs/plugins.md",
        title: "Plugins Ledger",
        desc: "Agent Plugins v1.0.0 compatibility target, current implementation status, and safety requirements",
      },
      {
        route: "/docs/sessions/",
        md: "docs/sessions.md",
        title: "Sessions & Context",
        desc: "SQLite WAL history, repository map, adaptive compaction, prompt-cache accounting, parallel reads, durable jobs, and cost tracking",
      },
      {
        route: "/docs/api/",
        md: "docs/api.md",
        title: "API & Headless",
        desc: "Implemented loopback HTTP endpoints, asynchronous session turns, approval flows, bearer auth, and replayable SSE events",
      },
    ],
  },
  {
    heading: "Documentation: Trust",
    pages: [
      {
        route: "/docs/security/",
        md: "docs/security.md",
        title: "Security",
        desc: "Loopback storage, graduated execution policy, approval-before-effect, and shell/MCP sandboxes across Linux, macOS, and Windows",
      },
      {
        route: "/docs/architecture/",
        md: "docs/architecture.md",
        title: "Architecture",
        desc: "V-native Veasel runtime: loopback HTTP/SSE, SQLite sessions, json2 contracts, and permission-before-effect design",
      },
      {
        route: "/docs/self-hosted/",
        md: "docs/self-hosted.md",
        title: "Self-Hosted",
        desc: "Run Veasel Self-Hosted with organizations, teams, RBAC, agent fleets, runner nodes, AES-256-GCM sealed secrets, and OIDC/proxy auth",
      },
      {
        route: "/docs/troubleshooting/",
        md: "docs/troubleshooting.md",
        title: "Troubleshooting",
        desc: "Diagnose and fix common Veasel install, connect, sandbox, and session issues",
      },
      {
        route: "/docs/faq/",
        md: "docs/faq.md",
        title: "FAQ",
        desc: "Common questions on capabilities, providers, local storage, original artwork, and contributing",
      },
      {
        route: "/docs/roadmap/",
        md: "docs/roadmap.md",
        title: "Roadmap",
        desc: "Verified Veasel foundation and upcoming milestones across Desktop, Terminal, CLI, and self-hosted deployments",
      },
    ],
  },
];

export const EXTRA_MIRROR_PAGES = [
  {
    route: "/acknowledgments/",
    md: "acknowledgments.md",
    title: "Acknowledgments",
    desc: "Open-source projects Veasel depends on, implements, adapts, and learns from, with licenses and attribution",
  },
  {
    route: "/start/",
    md: "start.md",
    title: "Start Redirect",
    desc: "Legacy entry route redirecting to the 2-minute Veasel Desktop onboarding page at /try/",
  },
];

export const OPTIONAL_LINKS = [
  {
    title: "Acknowledgments",
    url: `${SITE_URL}/acknowledgments.md`,
    desc: "Open-source dependencies, licenses, and attribution",
  },
  {
    title: "Veasel GitHub Repository",
    url: "https://github.com/veasel-labs/veasel",
    desc: "Core runtime, CLI, Desktop, and Terminal source code (MIT)",
  },
  {
    title: "Veasel Self-Hosted Repository",
    url: "https://github.com/veasel-labs/veasel-self-hosted",
    desc: "Docker Compose, Helm chart, OpenTofu AWS, GitOps, and home lab deployment manifests",
  },
  {
    title: "Agent Toolkit Repository",
    url: "https://github.com/veasel-labs/agent-toolkit",
    desc: "Reusable agent workflows, skills, and tooling maintained by Veasel Labs",
  },
  {
    title: "Releases & Checksums",
    url: "https://github.com/veasel-labs/veasel/releases",
    desc: "Published Veasel binaries, installers, release.json metadata, and SHA256SUMS",
  },
  {
    title: "Homebrew Tap (macOS Apple Silicon)",
    url: "https://github.com/veasel-labs/homebrew-tap",
    desc: "Official Homebrew casks for veasel-desktop and veasel-code",
  },
  {
    title: "Arch Linux AUR Package",
    url: "https://github.com/veasel-labs/aur-package",
    desc: "Official AUR package definitions for veasel-desktop-bin and veasel-code-bin",
  },
  {
    title: "GitHub Discussions",
    url: "https://github.com/veasel-labs/veasel/discussions",
    desc: "Community Q&A, ideas, and design discussions",
  },
  {
    title: "Discord Community",
    url: "https://discord.gg/bR5VyATgka",
    desc: "Real-time community chat and contributor support",
  },
  {
    title: "Enterprise Adoption Support",
    url: "https://github.com/veasel-labs/veasel/issues/new?template=enterprise-adoption.yml",
    desc: "Submit an enterprise adoption or self-hosted deployment inquiry",
  },
  {
    title: "GitHub Sponsors",
    url: "https://github.com/sponsors/ulises-jeremias",
    desc: "Support ongoing MIT open-source Veasel development",
  },
  {
    title: "Third-Party Notices",
    url: "https://github.com/veasel-labs/website/blob/main/THIRD_PARTY_NOTICES.md",
    desc: "Website licensing and brand art notices",
  },
];

export function normalizeDashes(input) {
  return input
    .replace(/&(?:mdash|ndash);/gi, "-")
    .replace(/[\u2013\u2014]/g, "-");
}

export function decodeEntities(input) {
  return normalizeDashes(
    input
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
      .replace(/&#x([0-9a-fA-F]+);/g, (_, n) =>
        String.fromCharCode(parseInt(n, 16)),
      ),
  );
}

function stripTags(input) {
  return decodeEntities(
    input.replace(/<br\b[^>]*>/gi, " ").replace(/<[^>]+>/g, ""),
  )
    .replace(/\s+/g, " ")
    .trim();
}

function resolveDocLink(href, config) {
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(href)) return href;
  if (href.startsWith("/")) {
    const clean =
      config.basePath && href.startsWith(`${config.basePath}/`)
        ? href.slice(config.basePath.length)
        : config.basePath && href === config.basePath
          ? "/"
          : href;
    return `${config.siteUrl}${clean}`;
  }
  return href;
}

function inlineToMd(html, config) {
  let s = html;
  s = s.replace(
    /<a\b[^>]*class="[^"]*anchor-link[^"]*"[^>]*>[\s\S]*?<\/a>/gi,
    "",
  );
  s = s.replace(/<code\b[^>]*>([\s\S]*?)<\/code>/gi, (_, inner) => {
    const code = decodeEntities(inner.replace(/<[^>]+>/g, "")).trim();
    return code ? `\`${code}\`` : "";
  });
  s = s.replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, __, inner) => {
    const txt = stripTags(inner);
    return txt ? `**${txt}**` : "";
  });
  s = s.replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, __, inner) => {
    const txt = stripTags(inner);
    return txt ? `*${txt}*` : "";
  });
  s = s.replace(
    /<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi,
    (_, href, inner) => {
      const label = stripTags(inner);
      if (!label) return "";
      if (href.startsWith("#")) return label;
      const url = resolveDocLink(href, config);
      return `[${label}](${url})`;
    },
  );
  s = s.replace(/<[^>]+>/g, "");
  return decodeEntities(s)
    .replace(/[ \t]+/g, " ")
    .trim();
}

function tableToMarkdown(tableHtml, config) {
  const rows = [];
  for (const trMatch of tableHtml.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [];
    for (const cMatch of trMatch[1].matchAll(
      /<(th|td)\b[^>]*>([\s\S]*?)<\/\1>/gi,
    )) {
      const cell = inlineToMd(cMatch[2], config)
        .replace(/\|/g, "\\|")
        .replace(/\s+/g, " ")
        .trim();
      cells.push(cell);
    }
    if (cells.length > 0) rows.push(cells);
  }
  if (rows.length === 0) return "";
  const cols = Math.max(...rows.map((r) => r.length));
  const padRow = (r) => {
    const out = [...r];
    while (out.length < cols) out.push("");
    return `| ${out.join(" | ")} |`;
  };
  const lines = [padRow(rows[0]), `| ${Array(cols).fill("---").join(" | ")} |`];
  for (let i = 1; i < rows.length; i += 1) {
    lines.push(padRow(rows[i]));
  }
  return `\n\n${lines.join("\n")}\n\n`;
}

function stripElementByMarker(html, markerPattern) {
  let out = html;
  const startRegex = new RegExp(
    `<([a-z0-9]+)\\b[^>]*${markerPattern}[^>]*>`,
    "i",
  );
  while (true) {
    const match = startRegex.exec(out);
    if (!match) break;
    const tagName = match[1].toLowerCase();
    const openEnd = match.index + match[0].length;
    const tokenRegex = new RegExp(`<(\\/)?${tagName}\\b[^>]*>`, "gi");
    tokenRegex.lastIndex = openEnd;
    let depth = 1;
    let closeEnd = out.length;
    while (depth > 0) {
      const next = tokenRegex.exec(out);
      if (!next) {
        closeEnd = out.length;
        break;
      }
      if (next[1] === "/") {
        depth -= 1;
        if (depth === 0) {
          closeEnd = next.index + next[0].length;
        }
      } else if (!next[0].endsWith("/>")) {
        depth += 1;
      }
    }
    out = out.slice(0, match.index) + out.slice(closeEnd);
  }
  return out;
}

export function htmlToMarkdown(
  fullHtml,
  pageMeta,
  config = resolveSiteConfig(),
) {
  const mainMatch = fullHtml.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  let body = mainMatch ? mainMatch[1] : fullHtml;

  // Strip comments, scripts, styles, SVGs, canvases, interactive agent toolbar, and form controls
  body = body.replace(/<!--[\s\S]*?-->/g, "");
  body = body.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  body = body.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "");
  body = body.replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, "");
  body = body.replace(/<template\b[^>]*>[\s\S]*?<\/template>/gi, "");
  body = body.replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, "");
  body = body.replace(/<canvas\b[^>]*>[\s\S]*?<\/canvas>/gi, "");
  body = stripElementByMarker(body, "data-agent-docs-bar");
  body = stripElementByMarker(body, 'aria-label="Documentation"');
  body = stripElementByMarker(body, 'class="[^"]*docs-sidebar[^"]*"');
  body = body.replace(/<button\b[^>]*>[\s\S]*?<\/button>/gi, "");
  body = body.replace(/<select\b[^>]*>[\s\S]*?<\/select>/gi, "");
  body = body.replace(/<input\b[^>]*>/gi, "");
  body = body.replace(/<label\b[^>]*>[\s\S]*?<\/label>/gi, "");

  // Protect <pre><code> blocks with language detection
  const codeBlocks = [];
  body = body.replace(
    /<pre\b[^>]*>\s*<code\b([^>]*)>([\s\S]*?)<\/code>\s*<\/pre>/gi,
    (_, attrs, inner) => {
      const langMatch = attrs.match(/language-([a-z0-9_+-]+)/i);
      const lang = langMatch ? langMatch[1] : "";
      const code = decodeEntities(inner.replace(/<[^>]+>/g, "")).replace(
        /\n$/,
        "",
      );
      if (!code.trim()) return "";
      const idx = codeBlocks.length;
      codeBlocks.push(`\n\n\`\`\`${lang}\n${code}\n\`\`\`\n\n`);
      return `@@CODEBLOCK_${idx}@@`;
    },
  );

  // Protect tables
  body = body.replace(/<table\b[^>]*>[\s\S]*?<\/table>/gi, (tbl) => {
    const mdTbl = tableToMarkdown(tbl, config);
    if (!mdTbl) return "";
    const idx = codeBlocks.length;
    codeBlocks.push(mdTbl);
    return `@@CODEBLOCK_${idx}@@`;
  });

  // Convert headings
  body = body.replace(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi, (_, inner) => {
    const txt = stripTags(inner);
    return txt ? `\n\n# ${txt}\n\n` : "";
  });
  body = body.replace(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi, (_, inner) => {
    const txt = stripTags(inner);
    return txt ? `\n\n## ${txt}\n\n` : "";
  });
  body = body.replace(/<h3\b[^>]*>([\s\S]*?)<\/h3>/gi, (_, inner) => {
    const txt = stripTags(inner);
    return txt ? `\n\n### ${txt}\n\n` : "";
  });
  body = body.replace(/<h4\b[^>]*>([\s\S]*?)<\/h4>/gi, (_, inner) => {
    const txt = stripTags(inner);
    return txt ? `\n\n#### ${txt}\n\n` : "";
  });

  // Convert blockquotes, lists, and paragraphs
  body = body.replace(
    /<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi,
    (_, inner) => {
      const md = inlineToMd(inner, config);
      if (!md) return "";
      const quoted = md
        .split("\n")
        .map((line) => `> ${line}`)
        .join("\n");
      return `\n\n${quoted}\n\n`;
    },
  );
  body = body.replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (_, inner) => {
    const md = inlineToMd(inner, config);
    return md ? `\n- ${md}` : "";
  });
  body = body.replace(/<\/(?:ul|ol)>/gi, "\n\n");
  body = body.replace(/<p\b[^>]*>([\s\S]*?)<\/p>/gi, (_, inner) => {
    const md = inlineToMd(inner, config);
    return md ? `\n\n${md}\n\n` : "";
  });
  body = body.replace(/<dt\b[^>]*>([\s\S]*?)<\/dt>/gi, (_, inner) => {
    const md = inlineToMd(inner, config);
    return md ? `\n\n**${md}**` : "";
  });
  body = body.replace(/<dd\b[^>]*>([\s\S]*?)<\/dd>/gi, (_, inner) => {
    const md = inlineToMd(inner, config);
    return md ? `\n${md}\n` : "";
  });
  body = body.replace(/<br\b[^>]*>/gi, "\n");

  // Preserve standalone links that were not inside <p>/<li>
  body = body.replace(
    /<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi,
    (_, href, inner) => {
      const label = stripTags(inner);
      if (!label || href.startsWith("#")) return label ? ` ${label} ` : "";
      const url = resolveDocLink(href, config);
      return ` [${label}](${url}) `;
    },
  );

  // Strip remaining HTML tags
  body = body.replace(/<[^>]+>/g, "\n");
  body = decodeEntities(body);

  // Restore code blocks and tables
  body = body.replace(
    /@@CODEBLOCK_(\d+)@@/g,
    (_, idx) => codeBlocks[Number(idx)] || "",
  );

  // Clean whitespace
  const cleanedLines = body
    .split("\n")
    .map((line) =>
      line.replace(/[ \t]+$/g, "").replace(/^ {2,}(?=[-#|>])/g, ""),
    )
    .filter((line, i, arr) => !(line === "" && arr[i - 1] === ""));

  const normalized = normalizeDashes(
    cleanedLines
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
  );

  const headerLines = [
    `Source: ${config.siteUrl}${pageMeta.route}`,
    `Markdown: ${config.siteUrl}/${pageMeta.md}`,
    `Index: ${config.siteUrl}/llms.txt`,
  ];

  return `${headerLines.join("\n")}\n\n${normalized}\n`;
}

export function buildLlmsTxt(config = resolveSiteConfig()) {
  const lines = [
    "# Veasel",
    "",
    "> Veasel is a 100% free, MIT open-source agentic platform across Desktop (powered by Vulpi), Terminal (SolidJS + OpenTUI), CLI, and self-hosted enterprise servers. Run coding agents with your own AI providers or local models over a loopback HTTP/SSE daemon with SQLite WAL storage and approval-before-effect sandboxing.",
    "",
    "Every HTML page on this site has a clean Markdown `.md` mirror stripped of navigation chrome, SVGs, canvases, and interactive toolbars. Start with the links below, or fetch the single-file full context when your context window allows it.",
    "",
    `- Full single-file context: [llms-full.txt](${config.siteUrl}/llms-full.txt)`,
    `- Documentation overview: [Docs Overview](${config.siteUrl}/docs/index.md)`,
    "",
  ];

  for (const section of LLMS_SECTIONS) {
    lines.push(`## ${section.heading}`);
    lines.push("");
    for (const page of section.pages) {
      lines.push(
        `- [${page.title}](${config.siteUrl}/${page.md}): ${page.desc}`,
      );
    }
    lines.push("");
  }

  lines.push("## Optional");
  lines.push("");
  for (const opt of OPTIONAL_LINKS) {
    const url = opt.url.startsWith(SITE_URL)
      ? `${config.siteUrl}${opt.url.slice(SITE_URL.length)}`
      : opt.url;
    lines.push(`- [${opt.title}](${url}): ${opt.desc}`);
  }
  lines.push("");

  return normalizeDashes(lines.join("\n"));
}

function listHtmlFiles(directory) {
  const entries = fs.readdirSync(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...listHtmlFiles(full));
    } else if (entry.name.endsWith(".html")) {
      files.push(full);
    }
  }
  return files;
}

function htmlRelToPageMeta(htmlRel) {
  const normalized = htmlRel.split(path.sep).join("/");
  if (normalized === "index.html") {
    return { route: "/", md: "index.md" };
  }
  if (normalized === "docs/index.html") {
    return { route: "/docs/", md: "docs/index.md" };
  }
  if (normalized.endsWith("/index.html")) {
    const dir = normalized.slice(0, -"/index.html".length);
    return { route: `/${dir}/`, md: `${dir}.md` };
  }
  const stem = normalized.slice(0, -".html".length);
  return { route: `/${stem}/`, md: `${stem}.md` };
}

export function generateLlmsArtifacts(distDir, config = resolveSiteConfig()) {
  if (!fs.existsSync(distDir)) {
    throw new Error(`dist directory not found: ${distDir}`);
  }

  const curatedPages = LLMS_SECTIONS.flatMap((s) => s.pages);
  const knownByMd = new Map(
    [...curatedPages, ...EXTRA_MIRROR_PAGES].map((p) => [p.md, p]),
  );

  // Verify every curated page exists in dist/
  for (const page of curatedPages) {
    const htmlRel =
      page.route === "/"
        ? "index.html"
        : `${page.route.replace(/^\/|\/$/g, "")}/index.html`;
    const htmlPath = path.join(distDir, htmlRel);
    if (!fs.existsSync(htmlPath)) {
      throw new Error(`Missing HTML for llms mirror: ${htmlRel}`);
    }
  }

  // Discover every HTML file in dist/ so new pages always receive a .md mirror
  const allHtmlFiles = listHtmlFiles(distDir).sort();
  const orderedPages = [];
  const seenHtmlRel = new Set();

  for (const page of [...curatedPages, ...EXTRA_MIRROR_PAGES]) {
    const htmlRel =
      page.route === "/"
        ? "index.html"
        : `${page.route.replace(/^\/|\/$/g, "")}/index.html`;
    if (fs.existsSync(path.join(distDir, htmlRel))) {
      orderedPages.push({ ...page, htmlRel });
      seenHtmlRel.add(htmlRel.split(path.sep).join("/"));
    }
  }

  for (const absPath of allHtmlFiles) {
    const htmlRel = path.relative(distDir, absPath).split(path.sep).join("/");
    if (seenHtmlRel.has(htmlRel)) continue;
    const meta = htmlRelToPageMeta(htmlRel);
    const known = knownByMd.get(meta.md);
    orderedPages.push({
      route: known?.route ?? meta.route,
      md: meta.md,
      title: known?.title ?? meta.route,
      htmlRel,
    });
    seenHtmlRel.add(htmlRel);
  }

  const fullParts = [
    "# Veasel (Full Documentation Context)",
    "",
    `> Complete Markdown export of all ${orderedPages.length} Veasel website and documentation pages.`,
    "",
    `Canonical index: ${config.siteUrl}/llms.txt`,
    "",
  ];

  let count = 0;
  for (const page of orderedPages) {
    const htmlPath = path.join(distDir, page.htmlRel);
    const html = fs.readFileSync(htmlPath, "utf8");
    const md = htmlToMarkdown(html, page, config);
    const outPath = path.join(distDir, page.md);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, md, "utf8");
    fullParts.push("---\n");
    fullParts.push(md);
    count += 1;
  }

  const llmsTxt = buildLlmsTxt(config);
  const llmsFullTxt = normalizeDashes(fullParts.join("\n"));
  fs.writeFileSync(path.join(distDir, "llms.txt"), llmsTxt, "utf8");
  fs.writeFileSync(path.join(distDir, "llms-full.txt"), llmsFullTxt, "utf8");

  return { count, llmsTxtBytes: Buffer.byteLength(llmsTxt, "utf8") };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const distDir = path.resolve(REPO_ROOT, process.argv[2] || "dist");
  const config = resolveSiteConfig();
  const { count } = generateLlmsArtifacts(distDir, config);
  console.log(
    `Generated llms.txt, llms-full.txt, and ${count} clean Markdown mirrors in ${path.relative(REPO_ROOT, distDir)}/ (${config.siteUrl})`,
  );
}
