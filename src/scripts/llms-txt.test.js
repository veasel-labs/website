import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import {
  mkdtemp,
  mkdir,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  buildLlmsTxt,
  decodeEntities,
  generateLlmsArtifacts,
  htmlToMarkdown,
  LLMS_SECTIONS,
  resolveSiteConfig,
} from "../../scripts/generate-llms.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
const distDir = path.join(root, "dist");

async function walkFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const out = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...(await walkFiles(full)));
    } else {
      out.push(full);
    }
  }
  return out;
}

describe("llmstxt.org v2.1 generator", () => {
  it("builds strict llmstxt.org v2.1 index with all sections and zero em/en-dashes", () => {
    const vercelConfig = resolveSiteConfig({ VERCEL: "1" });
    const txt = buildLlmsTxt(vercelConfig);

    assert.match(txt, /^# Veasel\n\n> /);
    assert.match(txt, /https:\/\/www\.veasel\.dev\/llms-full\.txt/);
    assert.match(txt, /## Overview & Product/);
    assert.match(txt, /## Solutions/);
    assert.match(txt, /## Performance & Evals/);
    assert.match(txt, /## Documentation: Start/);
    assert.match(txt, /## Documentation: Work/);
    assert.match(txt, /## Documentation: Trust/);
    assert.match(txt, /## Optional/);
    assert.ok(!txt.includes("\u2014"), "llms.txt must not contain em-dash");
    assert.ok(!txt.includes("\u2013"), "llms.txt must not contain en-dash");

    for (const section of LLMS_SECTIONS) {
      for (const page of section.pages) {
        assert.ok(
          txt.includes(`https://www.veasel.dev/${page.md}`),
          `llms.txt must link ${page.md}`,
        );
      }
    }

    const ghConfig = resolveSiteConfig({});
    const ghTxt = buildLlmsTxt(ghConfig);
    assert.match(
      ghTxt,
      /https:\/\/veasel-labs\.github\.io\/website\/llms-full\.txt/,
    );
    assert.match(
      ghTxt,
      /https:\/\/veasel-labs\.github\.io\/website\/docs\/quickstart\.md/,
    );
  });

  it("normalizes HTML entities and strips chrome, scripts, SVGs, and AgentDocsBar", () => {
    assert.equal(
      decodeEntities("A &mdash; B &ndash; C \u2014 D \u2013 E"),
      "A - B - C - D - E",
    );

    const sampleHtml = `
      <!doctype html>
      <html>
        <body>
          <div data-agent-docs-bar><span>For Humans</span><div><span>For Agents</span></div></div>
          <main id="main">
            <aside class="docs-sidebar" aria-label="Documentation"><nav>Sidebar Nav</nav></aside>
            <script>window.evil = 1;</script>
            <style>.x { color: red; }</style>
            <svg><path d="M0 0" /></svg>
            <canvas></canvas>
            <h1>Quickstart &mdash; Veasel</h1>
            <p>Install via <a href="/website/downloads/">Downloads</a> &ndash; MIT licensed.</p>
            <pre><code class="language-bash">curl -sL https://www.veasel.dev/llms.txt</code></pre>
            <table>
              <thead><tr><th>Surface</th><th>Status</th></tr></thead>
              <tbody><tr><td>Desktop</td><td>Ready &mdash; MIT</td></tr></tbody>
            </table>
          </main>
        </body>
      </html>
    `;

    const config = resolveSiteConfig({});
    const md = htmlToMarkdown(
      sampleHtml,
      { route: "/docs/quickstart/", md: "docs/quickstart.md" },
      config,
    );

    assert.match(
      md,
      /^Source: https:\/\/veasel-labs\.github\.io\/website\/docs\/quickstart\//,
    );
    assert.match(
      md,
      /Markdown: https:\/\/veasel-labs\.github\.io\/website\/docs\/quickstart\.md/,
    );
    assert.match(md, /# Quickstart - Veasel/);
    assert.match(
      md,
      /\[Downloads\]\(https:\/\/veasel-labs\.github\.io\/website\/downloads\/\)/,
    );
    assert.match(
      md,
      /```bash\ncurl -sL https:\/\/www\.veasel\.dev\/llms\.txt\n```/,
    );
    assert.match(md, /\| Surface \| Status \|/);
    assert.match(md, /\| Desktop \| Ready - MIT \|/);
    assert.doesNotMatch(
      md,
      /For Humans|For Agents|Sidebar Nav|window\.evil|M0 0/,
    );
    assert.ok(!md.includes("\u2014"), "markdown must not contain em-dash");
    assert.ok(!md.includes("\u2013"), "markdown must not contain en-dash");
  });

  it("generates mirrors for all curated pages plus extra HTML files in dist", async () => {
    const tmpDist = await mkdtemp(path.join(os.tmpdir(), "veasel-llms-"));
    try {
      const curated = LLMS_SECTIONS.flatMap((s) => s.pages);
      for (const page of curated) {
        const rel =
          page.route === "/"
            ? "index.html"
            : `${page.route.replace(/^\/|\/$/g, "")}/index.html`;
        const full = path.join(tmpDist, rel);
        await mkdir(path.dirname(full), { recursive: true });
        await writeFile(
          full,
          `<main><h1>${page.title}</h1><p>${page.desc} &mdash; test</p></main>`,
          "utf8",
        );
      }
      await mkdir(path.join(tmpDist, "extra-page"), { recursive: true });
      await writeFile(
        path.join(tmpDist, "extra-page/index.html"),
        `<main><h1>Extra</h1><p>Mirrored automatically &ndash; ok.</p></main>`,
        "utf8",
      );

      const { count } = generateLlmsArtifacts(
        tmpDist,
        resolveSiteConfig({ VERCEL: "1" }),
      );
      assert.equal(count, curated.length + 1);
      assert.ok(existsSync(path.join(tmpDist, "llms.txt")));
      assert.ok(existsSync(path.join(tmpDist, "llms-full.txt")));
      assert.ok(existsSync(path.join(tmpDist, "extra-page.md")));
      const extraMd = await readFile(
        path.join(tmpDist, "extra-page.md"),
        "utf8",
      );
      assert.match(extraMd, /Mirrored automatically - ok\./);
      assert.ok(!extraMd.includes("\u2013"));
      assert.ok(!extraMd.includes("\u2014"));
    } finally {
      await rm(tmpDist, { recursive: true, force: true });
    }
  });
});

describe("HTML discovery tags and agent-facing layout integration", () => {
  it("wires discovery link tags, AgentDocsBar, and footer links in SiteLayout", async () => {
    const layout = await readFile(
      path.join(root, "src/layouts/SiteLayout.astro"),
      "utf8",
    );
    const robots = await readFile(path.join(root, "public/robots.txt"), "utf8");
    const bar = await readFile(
      path.join(root, "src/components/AgentDocsBar.astro"),
      "utf8",
    );

    assert.match(layout, /rel="alternate"[\s\S]*?type="text\/markdown"/);
    assert.match(layout, /rel="describedby"[\s\S]*?type="text\/markdown"/);
    assert.match(layout, /<AgentDocsBar\b/);
    assert.match(layout, /href=\{llmsHref\}>llms\.txt<\/a>/);
    assert.match(layout, /href=\{llmsFullHref\}>llms-full\.txt<\/a>/);
    assert.match(robots, /https:\/\/www\.veasel\.dev\/llms\.txt/);
    assert.match(robots, /https:\/\/www\.veasel\.dev\/llms-full\.txt/);
    assert.match(bar, /For Humans/);
    assert.match(bar, /For Agents/);
    assert.match(bar, /Copy Markdown/);
    assert.match(bar, /Copy curl/);
    assert.match(bar, /Copy agent prompt/);
    assert.ok(!bar.includes("\u2013"), "AgentDocsBar must not contain en-dash");
    assert.ok(!bar.includes("\u2014"), "AgentDocsBar must not contain em-dash");
  });

  it("validates built dist/ mirrors and HTML discovery tags when dist exists", async (t) => {
    if (!existsSync(distDir)) {
      t.skip("dist/ not built yet");
      return;
    }

    const llmsTxt = await readFile(path.join(distDir, "llms.txt"), "utf8");
    const llmsFullTxt = await readFile(
      path.join(distDir, "llms-full.txt"),
      "utf8",
    );
    assert.match(llmsTxt, /^# Veasel\n\n> /);
    assert.ok(llmsFullTxt.length > llmsTxt.length);
    assert.ok(!llmsTxt.includes("\u2014") && !llmsTxt.includes("\u2013"));
    assert.ok(
      !llmsFullTxt.includes("\u2014") && !llmsFullTxt.includes("\u2013"),
    );

    const allFiles = await walkFiles(distDir);
    const htmlFiles = allFiles.filter((f) => f.endsWith(".html"));
    assert.ok(htmlFiles.length > 0, "dist/ should contain HTML files");

    for (const htmlFile of htmlFiles) {
      const rel = path.relative(distDir, htmlFile).split(path.sep).join("/");
      const mdRel =
        rel === "index.html"
          ? "index.md"
          : rel === "docs/index.html"
            ? "docs/index.md"
            : rel.endsWith("/index.html")
              ? `${rel.slice(0, -"/index.html".length)}.md`
              : `${rel.slice(0, -".html".length)}.md`;
      const mdPath = path.join(distDir, mdRel);
      assert.ok(existsSync(mdPath), `Missing .md mirror for ${rel}: ${mdRel}`);

      const md = await readFile(mdPath, "utf8");
      assert.match(md, /^Source: /);
      assert.ok(!md.includes("\u2014"), `${mdRel} must not contain em-dash`);
      assert.ok(!md.includes("\u2013"), `${mdRel} must not contain en-dash`);

      const html = await readFile(htmlFile, "utf8");
      assert.match(
        html,
        /<link[^>]*rel="alternate"[^>]*type="text\/markdown"/i,
        `${rel} missing rel=alternate text/markdown`,
      );
      assert.match(
        html,
        /<link[^>]*rel="describedby"[^>]*type="text\/markdown"/i,
        `${rel} missing rel=describedby text/markdown`,
      );
    }
  });
});
