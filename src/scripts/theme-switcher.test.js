import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, it } from "node:test";
import {
  THEME_MODES,
  THEME_STORAGE_KEY,
  getThemeColor,
  normalizeThemeMode,
  resolveTheme,
} from "./theme.js";

const siteLayout = await readFile(
  new URL("../layouts/SiteLayout.astro", import.meta.url),
  "utf8",
);
const themeSwitcher = await readFile(
  new URL("../components/ThemeSwitcher.astro", import.meta.url),
  "utf8",
);
const globalCss = await readFile(
  new URL("../styles/global.css", import.meta.url),
  "utf8",
);

describe("Theme resolution helpers", () => {
  it("normalizes supported modes and falls back to system", () => {
    assert.equal(THEME_STORAGE_KEY, "veasel-theme");
    assert.deepEqual(THEME_MODES, ["system", "light", "dark"]);
    assert.equal(normalizeThemeMode("system"), "system");
    assert.equal(normalizeThemeMode("light"), "light");
    assert.equal(normalizeThemeMode("dark"), "dark");
    assert.equal(normalizeThemeMode(null), "system");
    assert.equal(normalizeThemeMode(undefined), "system");
    assert.equal(normalizeThemeMode("high-contrast"), "system");
  });

  it("resolves system mode from OS preference and respects explicit overrides", () => {
    assert.equal(resolveTheme("system", false), "light");
    assert.equal(resolveTheme("system", true), "dark");
    assert.equal(resolveTheme("light", true), "light");
    assert.equal(resolveTheme("light", false), "light");
    assert.equal(resolveTheme("dark", false), "dark");
    assert.equal(resolveTheme("dark", true), "dark");
    assert.equal(resolveTheme(null, true), "dark");
    assert.equal(resolveTheme("unknown", false), "light");
  });

  it("returns matching theme-color values for light and dark themes", () => {
    assert.equal(getThemeColor("light"), "#f7f8fa");
    assert.equal(getThemeColor("dark"), "#090a0d");
  });
});

describe("Zero-flash boot script, ThemeSwitcher component, and CSS tokens", () => {
  it("embeds a zero-flash inline theme script in SiteLayout <head>", () => {
    const headMatch = siteLayout.match(/<head>[\s\S]*?<\/head>/);
    assert.ok(headMatch, "<head> must exist in SiteLayout.astro");
    const head = headMatch[0];
    assert.match(head, /<script is:inline>/);
    assert.match(head, /"veasel-theme"/);
    assert.match(head, /prefers-color-scheme:\s*dark/);
    assert.match(head, /dataset\.theme\s*=/);
    assert.match(head, /dataset\.themeMode\s*=/);
    assert.match(head, /style\.colorScheme\s*=/);
    assert.match(siteLayout, /<ThemeSwitcher\s*\/>/);
  });

  it("renders accessible 3-mode ThemeSwitcher with SVG icons, keyboard nav, and OS sync", () => {
    assert.match(themeSwitcher, /role="group"/);
    assert.match(themeSwitcher, /data-theme-mode="system"/);
    assert.match(themeSwitcher, /data-theme-mode="light"/);
    assert.match(themeSwitcher, /data-theme-mode="dark"/);
    assert.match(themeSwitcher, /aria-pressed="true"/);
    assert.match(themeSwitcher, /<svg[\s\S]*aria-hidden="true"/);
    assert.match(themeSwitcher, /ArrowRight/);
    assert.match(themeSwitcher, /ArrowLeft/);
    assert.match(themeSwitcher, /Home/);
    assert.match(themeSwitcher, /End/);
    assert.match(themeSwitcher, /prefers-color-scheme:\s*dark/);
    assert.match(themeSwitcher, /addEventListener\("change"/);
    assert.match(themeSwitcher, /localStorage\.setItem/);
  });

  it("defines both light (Daylight) and dark (Obsidian) DESIGN_SYSTEM.md token palettes in global.css", () => {
    assert.match(globalCss, /:root\s*\{[\s\S]*?--paper:\s*#f7f8fa;/);
    assert.match(globalCss, /:root\s*\{[\s\S]*?--green-dark:\s*#047857;/);
    assert.match(globalCss, /:root\s*\{[\s\S]*?--accent-amber:\s*#f59e0b;/);
    assert.match(
      globalCss,
      /:root\[data-theme="dark"\]\s*\{[\s\S]*?--paper:\s*#090a0d;/,
    );
    assert.match(
      globalCss,
      /:root\[data-theme="dark"\]\s*\{[\s\S]*?--green:\s*#10b981;/,
    );
    assert.match(
      globalCss,
      /:root\[data-theme="dark"\]\s*\{[\s\S]*?--green-dark:\s*#10b981;/,
    );
  });
});
