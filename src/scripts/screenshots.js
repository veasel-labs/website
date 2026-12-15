import screenshotsManifest from "../data/screenshots-manifest.json";

const filesBySlot = new Map(
  (screenshotsManifest.files ?? []).map((entry) => [
    entry.slot ?? entry.name.replace(/\.[^.]+$/, ""),
    entry,
  ]),
);

/**
 * Resolve a screenshot slot from the synced manifest so pages stay aligned
 * whether captures arrive as PNG or WebP and carry updated dimensions.
 *
 * @param {string} slot
 * @param {string} basePath
 * @returns {{ src: string; width: number; height: number }}
 */
export function resolveScreenshot(slot, basePath) {
  const entry = filesBySlot.get(slot);
  const filename = entry?.name ?? `${slot}.webp`;
  return {
    src: `${basePath}/screenshots/${filename}`,
    width: entry?.width ?? 2880,
    height: entry?.height ?? 1800,
  };
}

/**
 * Return provenance metadata for the currently checked-in screenshots.
 *
 * @returns {{ commitSha: string | null; capturedAt: string | null }}
 */
export function screenshotProvenance() {
  return {
    commitSha: screenshotsManifest.commit_sha ?? null,
    capturedAt: screenshotsManifest.captured_at ?? null,
  };
}
