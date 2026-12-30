import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");

async function readDoc(relativePath) {
  return readFile(path.join(root, relativePath), "utf8");
}

describe("Desktop-first /try/ and /start/ onboarding routes", () => {
  it("renders /try/ with Vulpi Desktop default installers, 3-step run, and 4-rung TUI progression", async () => {
    const tryPage = await readDoc("src/pages/try.astro");

    assert.match(tryPage, /Try Veasel Desktop in two minutes/);
    assert.match(tryPage, /verified-release\.json/);
    assert.match(tryPage, /immutableRelease/);
    assert.match(tryPage, /data-try-os-btn=/);
    assert.match(tryPage, /Linux \.AppImage/);
    assert.match(tryPage, /macOS \.dmg/);
    assert.match(tryPage, /Windows \.exe/);
    assert.match(tryPage, /SHA256SUMS/);

    // Mascots & Obsidian/Daylight theme pairing
    assert.match(tryPage, /v-logo\.png/);
    assert.match(tryPage, /veasel-companion-v8\.png/);
    assert.match(tryPage, /data-try-light-src/);
    assert.match(tryPage, /data-try-dark-src/);

    // 3-step first run + 4-rung progression ladder
    assert.match(tryPage, /Download and open Vulpi Desktop/);
    assert.match(tryPage, /Connect any provider or run \$0 local/);
    assert.match(tryPage, /Start in Auto context/);
    assert.match(tryPage, /RUNG 01/);
    assert.match(tryPage, /RUNG 02/);
    assert.match(tryPage, /RUNG 03/);
    assert.match(tryPage, /RUNG 04/);
    assert.match(tryPage, /Ctrl\+Shift\+T/);
    assert.match(tryPage, /Veasel OpenTUI/);
    assert.match(
      tryPage,
      /Headless CLI &amp; Self-Hosted|Headless CLI & Self-Hosted/,
    );

    // basePath support
    assert.match(tryPage, /import\.meta\.env\.BASE_URL/);
    assert.match(tryPage, /\$\{basePath\}\/docs\/quickstart\//);
    assert.match(tryPage, /\$\{basePath\}\/docs\/desktop\//);
    assert.match(tryPage, /\$\{basePath\}\/docs\/tui\//);
    assert.match(tryPage, /\$\{basePath\}\/downloads\//);
  });

  it("renders /start/ as an instant redirect to basePath + /try/ with accessible fallback", async () => {
    const startPage = await readDoc("src/pages/start.astro");

    assert.match(startPage, /const tryUrl = `\$\{basePath\}\/try\/`/);
    assert.match(startPage, /http-equiv="refresh"/);
    assert.match(startPage, /canonicalOverride=\{tryUrl\}/);
    assert.match(startPage, /window\.location\.replace\(tryUrl\)/);
    assert.match(startPage, /Continue to \/try\//);
    assert.match(startPage, /<SiteLayout/);
  });

  it("wires /try/ into navigation, docs, index, and browser-qa.mjs", async () => {
    const siteLayout = await readDoc("src/layouts/SiteLayout.astro");
    const docsLayout = await readDoc("src/layouts/DocsLayout.astro");
    const docsIndex = await readDoc("src/pages/docs/index.astro");
    const quickstart = await readDoc("src/pages/docs/quickstart.astro");
    const install = await readDoc("src/pages/docs/install.astro");
    const browserQa = await readDoc("scripts/browser-qa.mjs");

    assert.match(siteLayout, /href:\s*"\/try\/"/);
    assert.match(siteLayout, /\$\{basePath\}\/try\//);
    assert.match(docsLayout, /href:\s*"\/try\/"/);
    assert.match(docsIndex, /href:\s*"\/try\/"/);
    assert.match(docsIndex, /Get Started \(Desktop First\)/);
    assert.match(quickstart, /Sixty seconds to/);
    assert.match(quickstart, /Progressing to Terminal UI &amp; Headless CLI/);
    assert.match(install, /1\. Install Vulpi Desktop/);
    assert.match(install, /2\. Install Veasel CLI &amp; OpenTUI/);
    assert.match(install, /3\. Self-Hosted \/ Docker \/ Helm/);

    assert.match(browserQa, /ALL_ROUTES\s*=\s*\[[\s\S]*?"\/try\/"/);
    assert.match(browserQa, /AXE_ROUTES\s*=\s*\[[\s\S]*?"\/try\/"/);
  });

  it("builds dist/try/index.html and dist/start/index.html with valid basePath redirect when built", async () => {
    const distDir = path.join(root, "dist");
    if (!existsSync(distDir)) return;

    const tryHtmlPath = path.join(distDir, "try", "index.html");
    const startHtmlPath = path.join(distDir, "start", "index.html");
    assert.ok(existsSync(tryHtmlPath), "dist/try/index.html must exist");
    assert.ok(existsSync(startHtmlPath), "dist/start/index.html must exist");

    const startHtml = await readFile(startHtmlPath, "utf8");
    const isPagesBase = startHtml.includes("/website/try/");
    const expectedTarget = isPagesBase ? "/website/try/" : "/try/";
    assert.ok(
      startHtml.includes(`url=${expectedTarget}`),
      `dist/start/index.html meta refresh must target ${expectedTarget}`,
    );
    assert.ok(
      startHtml.includes(`href="${expectedTarget}"`),
      `dist/start/index.html fallback link must target ${expectedTarget}`,
    );
  });

  it("verifies per-platform desktop fallback metadata, direct macOS .dmg link, and valid SHA256SUMS snippets", async () => {
    const release = JSON.parse(await readDoc("src/data/verified-release.json"));
    assert.ok(release.desktop.linux, "linux desktop entry must be present");
    assert.ok(release.desktop.macos, "macos desktop entry must be present");
    assert.ok(release.desktop.windows, "windows desktop entry must be present");

    const macDmg = release.desktop.macos.assets.find((name) =>
      name.endsWith(".dmg"),
    );
    assert.ok(macDmg, "macos desktop must include a .dmg asset");
    const macTag = release.desktop.macos.tag ?? release.tag;
    assert.ok(
      release.assets[macDmg]?.includes(`/download/${macTag}/${macDmg}`),
      "macos .dmg URL must match the verified macOS desktop tag",
    );
    assert.ok(
      release.asset_sizes?.[macDmg] > 0,
      "macos .dmg must have a verified positive byte size",
    );

    const distDir = path.join(root, "dist");
    if (!existsSync(distDir)) return;

    const tryHtml = await readFile(
      path.join(distDir, "try", "index.html"),
      "utf8",
    );
    const downloadsHtml = await readFile(
      path.join(distDir, "downloads", "index.html"),
      "utf8",
    );

    // /downloads/ renders all 3 desktop cards and Homebrew desktop cask
    assert.match(downloadsHtml, /data-desktop-platform="linux"/);
    assert.match(downloadsHtml, /data-desktop-platform="macos"/);
    assert.match(downloadsHtml, /data-desktop-platform="windows"/);
    assert.ok(
      downloadsHtml.includes(`href="${release.assets[macDmg]}"`),
      "dist/downloads/index.html must link directly to verified macOS .dmg",
    );
    assert.ok(
      downloadsHtml.includes("brew install --cask veasel-desktop"),
      "dist/downloads/index.html must expose brew install --cask veasel-desktop",
    );
    assert.ok(
      downloadsHtml.includes(`grep &#39;  ${macDmg}$&#39;`) ||
        downloadsHtml.includes(`grep '  ${macDmg}$'`),
      "dist/downloads/index.html macOS verify command must reference the exact verified .dmg filename",
    );

    // /try/ links directly to macOS .dmg, never renders empty (), and uses matching tag in verify command
    assert.ok(
      tryHtml.includes(
        `href="${release.assets[macDmg]}" data-try-os-btn="macos"`,
      ),
      "dist/try/index.html macOS button must link directly to verified .dmg",
    );
    assert.doesNotMatch(
      tryHtml,
      /\.(?:dmg|AppImage|deb|exe)\s*\(\)|(?:AppImage|Disk image|Installer)\s*\(\)/,
      "dist/try/index.html must not contain empty parentheses from missing installer sizes",
    );
    const verifyMacMatch = tryHtml.match(/data-verify-macos="([^"]+)"/);
    assert.ok(verifyMacMatch, "data-verify-macos attribute must be present");
    assert.ok(
      verifyMacMatch[1].includes(macDmg),
      "data-verify-macos must verify the exact macOS .dmg filename",
    );
    if (macTag !== release.tag) {
      assert.ok(
        verifyMacMatch[1].includes(`/download/${macTag}/SHA256SUMS`),
        "data-verify-macos must download SHA256SUMS from the trailing macOS desktop tag",
      );
      assert.ok(
        downloadsHtml.includes(macTag),
        "dist/downloads/index.html must display the trailing macOS desktop tag",
      );
    }
  });
});
