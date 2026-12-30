const previewTagPattern =
  /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)-next\.(0|[1-9]\d*)$/;
export const requiredPreviewAssets = [
  "SHA256SUMS",
  "release.json",
  "veasel-Linux.tar.gz",
  "veasel-macOS.tar.gz",
  "veasel-Windows.zip",
];
export const desktopPlatformOrder = ["linux", "macos", "windows"];
const distributableAssets = requiredPreviewAssets.slice(2);
const sha256Pattern = /^[a-f0-9]{64}$/;
const desktopPlatforms = {
  linux: {
    arch: "x86_64",
    names(version) {
      return [
        `veasel-desktop-${version}-linux-x86_64.deb`,
        `veasel-desktop-${version}-linux-amd64.deb`,
        `veasel-desktop-${version}-linux-x86_64.AppImage`,
      ];
    },
  },
  macos: {
    arch: "arm64",
    names(version) {
      return [`veasel-desktop-${version}-mac-arm64.dmg`];
    },
  },
  windows: {
    arch: "x86_64",
    names(version) {
      return [`veasel-desktop-${version}-win-x64.exe`];
    },
  },
};

function previewVersion(tag) {
  const match = previewTagPattern.exec(tag);
  return match ? match.slice(1).map(Number) : null;
}

function compareVersions(left, right) {
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) return left[index] - right[index];
  }
  return 0;
}

export function comparePreviewTags(leftTag, rightTag) {
  const left = previewVersion(leftTag);
  const right = previewVersion(rightTag);
  if (!left || !right) {
    throw new TypeError("preview tags must use the vX.Y.Z-next.N format");
  }
  return Math.sign(compareVersions(left, right));
}

export function newestPreviewRelease(releases) {
  return orderedPreviewReleases(releases)[0] ?? null;
}

export function verifiedPreviewRelease(
  release,
  { checksums, manifest, metadataDigests },
) {
  if (
    !release ||
    release.draft ||
    !release.prerelease ||
    release.immutable !== true
  ) {
    return null;
  }
  const tag = release.tag_name;
  const version = previewVersion(tag);
  if (!version || !manifest || !Array.isArray(manifest.assets)) return null;
  if (
    manifest.tag !== tag ||
    manifest.version !== tag.slice(1) ||
    manifest.channel !== "next" ||
    manifest.prerelease !== true ||
    typeof manifest.source_commit !== "string" ||
    !/^[a-f0-9]{40}$/i.test(manifest.source_commit)
  ) {
    return null;
  }

  const assets = releaseAssetMap(release);
  if (
    requiredPreviewAssets.some(
      (name) => sha256Digest(assets.get(name)?.digest) === null,
    )
  ) {
    return null;
  }

  const sums = parseChecksums(checksums);
  if (!sums) return null;
  const manifestAssets = new Map(
    manifest.assets
      .filter((asset) => asset && typeof asset.name === "string")
      .map((asset) => [asset.name, asset.sha256]),
  );

  for (const name of distributableAssets) {
    const githubDigest = sha256Digest(assets.get(name)?.digest);
    if (
      !githubDigest ||
      sums.get(name) !== githubDigest ||
      manifestAssets.get(name) !== githubDigest
    ) {
      return null;
    }
  }

  const desktop = {};
  const desktopNames = [];
  const assetSizes = {};
  const assetSha256 = {};

  for (const name of distributableAssets) {
    const asset = assets.get(name);
    const digest = sha256Digest(asset?.digest);
    if (digest) assetSha256[name] = digest;
    if (
      typeof asset?.size === "number" &&
      Number.isInteger(asset.size) &&
      asset.size > 0
    ) {
      assetSizes[name] = asset.size;
    }
  }

  for (const [platform, expected] of Object.entries(desktopPlatforms)) {
    const installer = manifest.platforms?.[platform]?.desktop;
    if (!installer || installer.status !== "published") continue;
    if (
      installer.ci_result !== "success" ||
      installer.kind !== "desktop-installer" ||
      installer.arch !== expected.arch ||
      typeof installer.signed !== "boolean" ||
      !Array.isArray(installer.assets) ||
      installer.assets.length === 0
    ) {
      return null;
    }

    const allowedNames = new Set(expected.names(tag.slice(1)));
    const names = [...new Set(installer.assets)];
    if (
      names.length !== installer.assets.length ||
      names.some((name) => typeof name !== "string" || !allowedNames.has(name))
    ) {
      return null;
    }

    for (const name of names) {
      const asset = assets.get(name);
      const githubDigest = sha256Digest(asset?.digest);
      if (
        !githubDigest ||
        sums.get(name) !== githubDigest ||
        manifestAssets.get(name) !== githubDigest
      ) {
        return null;
      }
      assetSha256[name] = githubDigest;
      if (
        typeof asset?.size === "number" &&
        Number.isInteger(asset.size) &&
        asset.size > 0
      ) {
        assetSizes[name] = asset.size;
      }
    }

    desktop[platform] = {
      arch: installer.arch,
      signed: installer.signed,
      assets: names,
    };
    desktopNames.push(...names);
  }

  for (const name of ["SHA256SUMS", "release.json"]) {
    if (metadataDigests?.[name] !== sha256Digest(assets.get(name)?.digest)) {
      return null;
    }
  }

  const releaseRoot = "https://github.com/veasel-labs/veasel/releases";
  return {
    immutable: true,
    tag,
    release_url: `${releaseRoot}/tag/${tag}`,
    source_commit: manifest.source_commit,
    desktop,
    assets: Object.fromEntries(
      [...requiredPreviewAssets, ...desktopNames].map((name) => [
        name,
        `${releaseRoot}/download/${tag}/${name}`,
      ]),
    ),
    ...(Object.keys(assetSizes).length > 0 ? { asset_sizes: assetSizes } : {}),
    ...(Object.keys(assetSha256).length > 0
      ? { asset_sha256: assetSha256 }
      : {}),
  };
}

export function missingDesktopPlatforms(verifiedRelease) {
  const desktop = verifiedRelease?.desktop ?? {};
  return desktopPlatformOrder.filter((platform) => {
    const entry = desktop[platform];
    return !entry || !Array.isArray(entry.assets) || entry.assets.length === 0;
  });
}

export function mergeDesktopFallbacks(primary, fallbackReleases = []) {
  if (!primary || primary.immutable !== true) return primary;

  const primaryDesktop = primary.desktop ?? {};
  const assets = { ...(primary.assets ?? {}) };
  const assetSizes = { ...(primary.asset_sizes ?? {}) };
  const assetSha256 = { ...(primary.asset_sha256 ?? {}) };
  const resolvedDesktop = {};

  for (const platform of desktopPlatformOrder) {
    const existing = primaryDesktop[platform];
    if (existing && Array.isArray(existing.assets) && existing.assets.length) {
      resolvedDesktop[platform] = {
        ...existing,
        assets: [...existing.assets],
      };
      continue;
    }

    for (const candidate of fallbackReleases) {
      if (
        !candidate ||
        candidate.immutable !== true ||
        !previewVersion(candidate.tag) ||
        comparePreviewTags(candidate.tag, primary.tag) >= 0
      ) {
        continue;
      }
      const entry = candidate.desktop?.[platform];
      if (!entry || !Array.isArray(entry.assets) || entry.assets.length === 0) {
        continue;
      }
      if (
        entry.assets.some(
          (name) =>
            typeof name !== "string" ||
            typeof candidate.assets?.[name] !== "string",
        )
      ) {
        continue;
      }

      const fallbackSha256 = {};
      for (const name of entry.assets) {
        assets[name] = candidate.assets[name];
        const size = candidate.asset_sizes?.[name];
        if (typeof size === "number" && Number.isInteger(size) && size > 0) {
          assetSizes[name] = size;
        }
        const digest =
          entry.sha256?.[name] ?? sha256Digest(candidate.asset_sha256?.[name]);
        if (sha256Digest(digest)) {
          fallbackSha256[name] = sha256Digest(digest);
          assetSha256[name] = sha256Digest(digest);
        }
      }

      resolvedDesktop[platform] = {
        arch: entry.arch,
        signed: entry.signed,
        assets: [...entry.assets],
        tag: candidate.tag,
        release_url: candidate.release_url,
        ...(typeof candidate.source_commit === "string"
          ? { source_commit: candidate.source_commit }
          : {}),
        ...(typeof candidate.assets?.SHA256SUMS === "string"
          ? { sha256sums_url: candidate.assets.SHA256SUMS }
          : {}),
        ...(typeof candidate.assets?.["release.json"] === "string"
          ? { release_json_url: candidate.assets["release.json"] }
          : {}),
        ...(Object.keys(fallbackSha256).length > 0
          ? { sha256: fallbackSha256 }
          : {}),
      };
      break;
    }
  }

  return {
    ...primary,
    desktop: resolvedDesktop,
    assets,
    ...(Object.keys(assetSizes).length > 0 ? { asset_sizes: assetSizes } : {}),
    ...(Object.keys(assetSha256).length > 0
      ? { asset_sha256: assetSha256 }
      : {}),
  };
}

/**
 * @typedef {{
 *   platform: string;
 *   arch: string;
 *   signed: boolean;
 *   assets: string[];
 *   tag: string;
 *   isFallback: boolean;
 *   releaseUrl: string;
 *   sha256sumsUrl: string;
 *   releaseJsonUrl: string;
 *   sha256: Record<string, string>;
 * }} ResolvedDesktopPlatform
 */

/**
 * @param {Record<string, any> | null | undefined} release
 * @param {string} platform
 * @returns {ResolvedDesktopPlatform | null}
 */
export function resolveDesktopPlatform(release, platform) {
  if (!release || typeof release !== "object") return null;
  const entry = release.desktop?.[platform];
  if (!entry || !Array.isArray(entry.assets) || entry.assets.length === 0) {
    return null;
  }
  const primaryTag = typeof release.tag === "string" ? release.tag : "";
  const tag =
    typeof entry.tag === "string" && entry.tag.length > 0
      ? entry.tag
      : primaryTag;
  const isFallback = Boolean(primaryTag && tag && tag !== primaryTag);
  const releaseUrl =
    typeof entry.release_url === "string" && entry.release_url.length > 0
      ? entry.release_url
      : isFallback
        ? ""
        : (release.release_url ?? "");
  const sha256sumsUrl =
    typeof entry.sha256sums_url === "string" && entry.sha256sums_url.length > 0
      ? entry.sha256sums_url
      : isFallback
        ? ""
        : (release.assets?.SHA256SUMS ?? "");
  const releaseJsonUrl =
    typeof entry.release_json_url === "string" &&
    entry.release_json_url.length > 0
      ? entry.release_json_url
      : isFallback
        ? ""
        : (release.assets?.["release.json"] ?? "");

  return {
    platform,
    arch: entry.arch,
    signed: entry.signed,
    assets: entry.assets,
    tag,
    isFallback,
    releaseUrl,
    sha256sumsUrl,
    releaseJsonUrl,
    sha256: entry.sha256 ?? {},
  };
}

export function orderedPreviewReleases(releases) {
  if (!Array.isArray(releases)) return [];
  return releases
    .filter((release) => {
      if (
        !release ||
        release.draft ||
        !release.prerelease ||
        release.immutable !== true
      ) {
        return false;
      }
      if (!previewVersion(release.tag_name)) return false;
      const assets = releaseAssetMap(release);
      return requiredPreviewAssets.every(
        (name) => sha256Digest(assets.get(name)?.digest) !== null,
      );
    })
    .sort((left, right) =>
      compareVersions(
        previewVersion(right.tag_name),
        previewVersion(left.tag_name),
      ),
    );
}

export function newerPreviewReleases(releases, baselineTag) {
  return orderedPreviewReleases(releases).filter(
    (release) => comparePreviewTags(release.tag_name, baselineTag) > 0,
  );
}

function releaseAssetMap(release) {
  if (!Array.isArray(release.assets)) return new Map();
  return new Map(
    release.assets
      .filter((asset) => asset && typeof asset.name === "string")
      .map((asset) => [asset.name, asset]),
  );
}

function sha256Digest(value) {
  if (typeof value !== "string") return null;
  const digest = value.startsWith("sha256:") ? value.slice(7) : value;
  return sha256Pattern.test(digest) ? digest : null;
}

function parseChecksums(checksums) {
  if (typeof checksums !== "string") return null;
  const entries = new Map();
  for (const line of checksums.trim().split(/\r?\n/)) {
    const match = /^([a-f0-9]{64})\s+\*?([^\s]+)$/.exec(line);
    if (!match || entries.has(match[2])) return null;
    entries.set(match[2], match[1]);
  }
  return entries;
}
