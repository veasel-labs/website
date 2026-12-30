import {
  comparePreviewTags,
  mergeDesktopFallbacks,
  missingDesktopPlatforms,
  newerPreviewReleases,
  orderedPreviewReleases,
} from "./releases.js";

export async function findVerifiedPreviewAdvance(
  releases,
  baselineTag,
  verifyRelease,
  onRejected = () => {},
) {
  const candidates = newerPreviewReleases(releases, baselineTag);
  if (candidates.length === 0) return null;

  const errors = [];
  for (const candidate of candidates) {
    try {
      const verified = await verifyRelease(candidate);
      if (!verified || verified.tag !== candidate.tag_name) {
        throw new Error("verification returned no matching release snapshot");
      }
      return verified;
    } catch (error) {
      errors.push(error);
      onRejected(candidate, error);
    }
  }

  throw new AggregateError(
    errors,
    `failed to verify all ${candidates.length} preview releases newer than ${baselineTag}`,
  );
}

export async function resolveVerifiedDesktopFallbacks(
  primary,
  releases,
  verifyRelease,
  onRejected = () => {},
) {
  const missing = missingDesktopPlatforms(primary);
  if (missing.length === 0) return primary;

  const remaining = new Set(missing);
  const verifiedFallbacks = [];
  const olderCandidates = orderedPreviewReleases(releases).filter(
    (candidate) => comparePreviewTags(candidate.tag_name, primary.tag) < 0,
  );

  for (const candidate of olderCandidates) {
    if (remaining.size === 0) break;
    try {
      const verified = await verifyRelease(candidate);
      if (
        !verified ||
        verified.immutable !== true ||
        verified.tag !== candidate.tag_name
      ) {
        throw new Error("verification returned no matching release snapshot");
      }
      let matched = false;
      for (const platform of [...remaining]) {
        const entry = verified.desktop?.[platform];
        if (
          entry &&
          Array.isArray(entry.assets) &&
          entry.assets.length > 0 &&
          entry.assets.every(
            (name) => typeof verified.assets?.[name] === "string",
          )
        ) {
          remaining.delete(platform);
          matched = true;
        }
      }
      if (matched) verifiedFallbacks.push(verified);
    } catch (error) {
      onRejected(candidate, error);
    }
  }

  return mergeDesktopFallbacks(primary, verifiedFallbacks);
}
