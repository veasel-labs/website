export const THEME_STORAGE_KEY = "veasel-theme";
export const THEME_MODES = ["system", "light", "dark"];

/**
 * Normalize a persisted or user-selected theme mode to a supported value.
 * @param {string | null | undefined} value
 * @returns {"system" | "light" | "dark"}
 */
export function normalizeThemeMode(value) {
  return value === "light" || value === "dark" || value === "system"
    ? value
    : "system";
}

/**
 * Resolve an effective theme ("light" | "dark") from mode and OS preference.
 * @param {string | null | undefined} mode
 * @param {boolean} prefersDark
 * @returns {"light" | "dark"}
 */
export function resolveTheme(mode, prefersDark) {
  const normalized = normalizeThemeMode(mode);
  if (normalized === "system") {
    return prefersDark ? "dark" : "light";
  }
  return normalized;
}

/**
 * Return the matching browser chrome theme-color hex for the resolved theme.
 * @param {"light" | "dark"} resolvedTheme
 * @returns {string}
 */
export function getThemeColor(resolvedTheme) {
  return resolvedTheme === "dark" ? "#090c10" : "#f7faf8";
}
