import assert from "node:assert/strict";
import test from "node:test";
import {
  mergeDesktopFallbacks,
  missingDesktopPlatforms,
  newestPreviewRelease,
  resolveDesktopPlatform,
  verifiedPreviewRelease,
} from "./releases.js";

const assetNames = [
  "SHA256SUMS",
  "release.json",
  "veasel-Linux.tar.gz",
  "veasel-macOS.tar.gz",
  "veasel-Windows.zip",
];

function release(tag, overrides = {}) {
  return {
    tag_name: tag,
    prerelease: true,
    draft: false,
    immutable: true,
    assets: assetNames.map((name) => ({
      name,
      digest: `sha256:${"a".repeat(64)}`,
    })),
    ...overrides,
  };
}

test("selects the highest complete preview by semantic version", () => {
  const older = release("v0.9.99-next.8");
  const newest = release("v1.0.0-next.0");

  assert.equal(newestPreviewRelease([newest, older]), newest);
});

test("ignores stable, draft, malformed, and incomplete releases", () => {
  const complete = release("v0.3.0-next.0");
  const stable = release("v9.0.0", { prerelease: false });
  const draft = release("v8.0.0-next.0", { draft: true });
  const malformed = release("v8.0.0-preview.0");
  const undigested = release("v6.0.0-next.0", {
    assets: assetNames.map((name) => ({ name })),
  });
  const incomplete = release("v7.0.0-next.0", {
    assets: [{ name: "veasel-Linux.tar.gz" }],
  });
  const mutable = release("v8.1.0-next.0", { immutable: false });

  assert.equal(
    newestPreviewRelease([
      stable,
      draft,
      malformed,
      undigested,
      incomplete,
      mutable,
      complete,
    ]),
    complete,
  );
});

test("returns null when no complete preview exists", () => {
  assert.equal(newestPreviewRelease([]), null);
  assert.equal(newestPreviewRelease(undefined), null);
});

test("refuses mutable releases for preview selection and fallback data", () => {
  for (const immutable of [false, undefined, null]) {
    const candidate = release("v1.2.3-next.4", { immutable });
    assert.equal(newestPreviewRelease([candidate]), null);
    assert.equal(
      verifiedPreviewRelease(candidate, {
        checksums: "",
        manifest: {},
        metadataDigests: {},
      }),
      null,
    );
  }
});

test("accepts fallback metadata only when GitHub, checksums, and manifest agree", () => {
  const candidate = release("v1.2.3-next.4");
  const verified = verifiedPreviewRelease(candidate, {
    checksums: [
      `${"a".repeat(64)}  veasel-Linux.tar.gz`,
      `${"a".repeat(64)}  veasel-macOS.tar.gz`,
      `${"a".repeat(64)}  veasel-Windows.zip`,
    ].join("\n"),
    manifest: {
      version: "1.2.3-next.4",
      tag: "v1.2.3-next.4",
      source_commit: "0123456789".repeat(4),
      channel: "next",
      prerelease: true,
      assets: [
        { name: "veasel-Linux.tar.gz", sha256: "a".repeat(64) },
        { name: "veasel-macOS.tar.gz", sha256: "a".repeat(64) },
        { name: "veasel-Windows.zip", sha256: "a".repeat(64) },
      ],
    },
    metadataDigests: {
      SHA256SUMS: "a".repeat(64),
      "release.json": "a".repeat(64),
    },
  });

  assert.equal(verified.tag, "v1.2.3-next.4");
  assert.equal(verified.immutable, true);
  assert.equal(verified.source_commit, "0123456789".repeat(4));
  assert.equal(
    verified.assets["veasel-Linux.tar.gz"],
    "https://github.com/veasel-labs/veasel/releases/download/v1.2.3-next.4/veasel-Linux.tar.gz",
  );
});

test("rejects mismatched artifact, manifest, and metadata digests", () => {
  const candidate = release("v1.2.3-next.4");
  const verification = {
    checksums: `${"b".repeat(64)}  veasel-Linux.tar.gz\n${"a".repeat(64)}  veasel-macOS.tar.gz\n${"a".repeat(64)}  veasel-Windows.zip`,
    manifest: {
      version: "1.2.3-next.4",
      tag: "v1.2.3-next.4",
      channel: "next",
      prerelease: true,
      assets: [
        { name: "veasel-Linux.tar.gz", sha256: "a".repeat(64) },
        { name: "veasel-macOS.tar.gz", sha256: "a".repeat(64) },
        { name: "veasel-Windows.zip", sha256: "a".repeat(64) },
      ],
    },
    metadataDigests: {
      SHA256SUMS: "a".repeat(64),
      "release.json": "a".repeat(64),
    },
  };

  assert.equal(verifiedPreviewRelease(candidate, verification), null);
  verification.checksums = `${"a".repeat(64)}  veasel-Linux.tar.gz\n${"a".repeat(64)}  veasel-macOS.tar.gz\n${"a".repeat(64)}  veasel-Windows.zip`;
  verification.metadataDigests["release.json"] = "b".repeat(64);
  assert.equal(verifiedPreviewRelease(candidate, verification), null);
});

test("includes desktop installers only when the manifest and both hash indexes agree", () => {
  const tag = "v0.102.3-next.0";
  const installerNames = [
    `veasel-desktop-${tag.slice(1)}-linux-amd64.deb`,
    `veasel-desktop-${tag.slice(1)}-linux-x86_64.AppImage`,
    `veasel-desktop-${tag.slice(1)}-mac-arm64.dmg`,
    `veasel-desktop-${tag.slice(1)}-win-x64.exe`,
  ];
  const installerDigest = "b".repeat(64);
  const candidate = release(tag, {
    assets: [
      ...release(tag).assets,
      ...installerNames.map((name) => ({
        name,
        digest: `sha256:${installerDigest}`,
      })),
    ],
  });
  const manifest = {
    version: tag.slice(1),
    tag,
    source_commit: "0123456789".repeat(4),
    channel: "next",
    prerelease: true,
    assets: [
      ...assetNames.slice(2).map((name) => ({
        name,
        sha256: "a".repeat(64),
      })),
      ...installerNames.map((name) => ({
        name,
        sha256: installerDigest,
      })),
    ],
    platforms: {
      linux: {
        desktop: {
          status: "published",
          ci_result: "success",
          arch: "x86_64",
          kind: "desktop-installer",
          signed: false,
          assets: installerNames.slice(0, 2),
        },
      },
      macos: {
        desktop: {
          status: "published",
          ci_result: "success",
          arch: "arm64",
          kind: "desktop-installer",
          signed: false,
          assets: installerNames.slice(2, 3),
        },
      },
      windows: {
        desktop: {
          status: "published",
          ci_result: "success",
          arch: "x86_64",
          kind: "desktop-installer",
          signed: false,
          assets: installerNames.slice(3),
        },
      },
    },
  };
  const verification = {
    checksums: [
      ...assetNames.slice(2).map((name) => `${"a".repeat(64)}  ${name}`),
      ...installerNames.map((name) => `${installerDigest}  ${name}`),
    ].join("\n"),
    manifest,
    metadataDigests: {
      SHA256SUMS: "a".repeat(64),
      "release.json": "a".repeat(64),
    },
  };

  const verified = verifiedPreviewRelease(candidate, verification);
  assert.deepEqual(verified.desktop, {
    linux: {
      arch: "x86_64",
      signed: false,
      assets: installerNames.slice(0, 2),
    },
    macos: {
      arch: "arm64",
      signed: false,
      assets: installerNames.slice(2, 3),
    },
    windows: {
      arch: "x86_64",
      signed: false,
      assets: installerNames.slice(3),
    },
  });
  assert.equal(
    verified.assets[installerNames[0]],
    `https://github.com/veasel-labs/veasel/releases/download/${tag}/${installerNames[0]}`,
  );

  verification.checksums = verification.checksums.replace(
    installerDigest,
    "c".repeat(64),
  );
  assert.equal(verifiedPreviewRelease(candidate, verification), null);
});

test("accepts linux-x86_64.deb desktop installers shipped by Vulpi releases", () => {
  const tag = "v0.129.2-next.0";
  const installerNames = [
    `veasel-desktop-${tag.slice(1)}-linux-x86_64.AppImage`,
    `veasel-desktop-${tag.slice(1)}-linux-x86_64.deb`,
    `veasel-desktop-${tag.slice(1)}-mac-arm64.dmg`,
    `veasel-desktop-${tag.slice(1)}-win-x64.exe`,
  ];
  const installerDigest = "d".repeat(64);
  const candidate = release(tag, {
    assets: [
      ...release(tag).assets,
      ...installerNames.map((name) => ({
        name,
        digest: `sha256:${installerDigest}`,
      })),
    ],
  });
  const manifest = {
    version: tag.slice(1),
    tag,
    source_commit: "a9047eab1a4423accabab16fada34aa14af9beb1",
    channel: "next",
    prerelease: true,
    assets: [
      ...assetNames.slice(2).map((name) => ({
        name,
        sha256: "a".repeat(64),
      })),
      ...installerNames.map((name) => ({
        name,
        sha256: installerDigest,
      })),
    ],
    platforms: {
      linux: {
        desktop: {
          status: "published",
          ci_result: "success",
          arch: "x86_64",
          kind: "desktop-installer",
          signed: false,
          assets: installerNames.slice(0, 2),
        },
      },
      macos: {
        desktop: {
          status: "published",
          ci_result: "success",
          arch: "arm64",
          kind: "desktop-installer",
          signed: false,
          assets: installerNames.slice(2, 3),
        },
      },
      windows: {
        desktop: {
          status: "published",
          ci_result: "success",
          arch: "x86_64",
          kind: "desktop-installer",
          signed: false,
          assets: installerNames.slice(3),
        },
      },
    },
  };
  const verification = {
    checksums: [
      ...assetNames.slice(2).map((name) => `${"a".repeat(64)}  ${name}`),
      ...installerNames.map((name) => `${installerDigest}  ${name}`),
    ].join("\n"),
    manifest,
    metadataDigests: {
      SHA256SUMS: "a".repeat(64),
      "release.json": "a".repeat(64),
    },
  };

  const verified = verifiedPreviewRelease(candidate, verification);
  assert.deepEqual(verified.desktop.linux.assets, installerNames.slice(0, 2));
  assert.equal(
    verified.assets[`veasel-desktop-${tag.slice(1)}-linux-x86_64.deb`],
    `https://github.com/veasel-labs/veasel/releases/download/${tag}/veasel-desktop-${tag.slice(1)}-linux-x86_64.deb`,
  );
});

test("records verified asset sizes and sha256 digests without altering desktop shape", () => {
  const tag = "v0.174.0-next.0";
  const appImage = `veasel-desktop-${tag.slice(1)}-linux-x86_64.AppImage`;
  const installerDigest = "e".repeat(64);
  const candidate = release(tag, {
    assets: [
      ...assetNames.map((name, idx) => ({
        name,
        size: 1000 + idx,
        digest: `sha256:${"a".repeat(64)}`,
      })),
      {
        name: appImage,
        size: 12970488,
        digest: `sha256:${installerDigest}`,
      },
    ],
  });
  const verified = verifiedPreviewRelease(candidate, {
    checksums: [
      ...assetNames.slice(2).map((name) => `${"a".repeat(64)}  ${name}`),
      `${installerDigest}  ${appImage}`,
    ].join("\n"),
    manifest: {
      version: tag.slice(1),
      tag,
      source_commit: "1d96158676208aba33e67157c8055bcd2a3c1b5a",
      channel: "next",
      prerelease: true,
      assets: [
        ...assetNames.slice(2).map((name) => ({
          name,
          sha256: "a".repeat(64),
        })),
        { name: appImage, sha256: installerDigest },
      ],
      platforms: {
        linux: {
          desktop: {
            status: "published",
            ci_result: "success",
            arch: "x86_64",
            kind: "desktop-installer",
            signed: false,
            assets: [appImage],
          },
        },
      },
    },
    metadataDigests: {
      SHA256SUMS: "a".repeat(64),
      "release.json": "a".repeat(64),
    },
  });

  assert.equal(verified.asset_sizes[appImage], 12970488);
  assert.equal(verified.asset_sizes["veasel-Linux.tar.gz"], 1002);
  assert.equal(verified.asset_sha256[appImage], installerDigest);
  assert.deepEqual(verified.desktop, {
    linux: {
      arch: "x86_64",
      signed: false,
      assets: [appImage],
    },
  });
});

test("mergeDesktopFallbacks fills missing macOS desktop from prior verified immutable release", () => {
  const primary = {
    immutable: true,
    tag: "v0.174.0-next.0",
    release_url:
      "https://github.com/veasel-labs/veasel/releases/tag/v0.174.0-next.0",
    source_commit: "1".repeat(40),
    desktop: {
      linux: {
        arch: "x86_64",
        signed: false,
        assets: ["veasel-desktop-0.174.0-next.0-linux-x86_64.AppImage"],
      },
      windows: {
        arch: "x86_64",
        signed: false,
        assets: ["veasel-desktop-0.174.0-next.0-win-x64.exe"],
      },
    },
    assets: {
      SHA256SUMS:
        "https://github.com/veasel-labs/veasel/releases/download/v0.174.0-next.0/SHA256SUMS",
      "release.json":
        "https://github.com/veasel-labs/veasel/releases/download/v0.174.0-next.0/release.json",
      "veasel-desktop-0.174.0-next.0-linux-x86_64.AppImage":
        "https://github.com/veasel-labs/veasel/releases/download/v0.174.0-next.0/veasel-desktop-0.174.0-next.0-linux-x86_64.AppImage",
      "veasel-desktop-0.174.0-next.0-win-x64.exe":
        "https://github.com/veasel-labs/veasel/releases/download/v0.174.0-next.0/veasel-desktop-0.174.0-next.0-win-x64.exe",
    },
    asset_sizes: {
      "veasel-desktop-0.174.0-next.0-linux-x86_64.AppImage": 12970488,
      "veasel-desktop-0.174.0-next.0-win-x64.exe": 13472954,
    },
  };
  const dmg = "veasel-desktop-0.172.1-next.0-mac-arm64.dmg";
  const dmgDigest = "4".repeat(64);
  const olderVerified = {
    immutable: true,
    tag: "v0.172.1-next.0",
    release_url:
      "https://github.com/veasel-labs/veasel/releases/tag/v0.172.1-next.0",
    source_commit: "2".repeat(40),
    desktop: {
      linux: {
        arch: "x86_64",
        signed: false,
        assets: ["veasel-desktop-0.172.1-next.0-linux-x86_64.AppImage"],
      },
      macos: {
        arch: "arm64",
        signed: false,
        assets: [dmg],
      },
    },
    assets: {
      SHA256SUMS:
        "https://github.com/veasel-labs/veasel/releases/download/v0.172.1-next.0/SHA256SUMS",
      "release.json":
        "https://github.com/veasel-labs/veasel/releases/download/v0.172.1-next.0/release.json",
      "veasel-desktop-0.172.1-next.0-linux-x86_64.AppImage":
        "https://github.com/veasel-labs/veasel/releases/download/v0.172.1-next.0/veasel-desktop-0.172.1-next.0-linux-x86_64.AppImage",
      [dmg]: `https://github.com/veasel-labs/veasel/releases/download/v0.172.1-next.0/${dmg}`,
    },
    asset_sizes: {
      [dmg]: 10750743,
    },
    asset_sha256: {
      [dmg]: dmgDigest,
    },
  };
  const mutableCandidate = {
    ...olderVerified,
    immutable: false,
    tag: "v0.173.0-next.0",
  };
  const newerCandidate = {
    ...olderVerified,
    tag: "v0.175.0-next.0",
  };

  assert.deepEqual(missingDesktopPlatforms(primary), ["macos"]);
  const merged = mergeDesktopFallbacks(primary, [
    mutableCandidate,
    newerCandidate,
    olderVerified,
  ]);

  assert.deepEqual(Object.keys(merged.desktop), ["linux", "macos", "windows"]);
  assert.deepEqual(merged.desktop.linux, primary.desktop.linux);
  assert.deepEqual(merged.desktop.windows, primary.desktop.windows);
  assert.deepEqual(merged.desktop.macos, {
    arch: "arm64",
    signed: false,
    assets: [dmg],
    tag: "v0.172.1-next.0",
    release_url: olderVerified.release_url,
    source_commit: olderVerified.source_commit,
    sha256sums_url: olderVerified.assets.SHA256SUMS,
    release_json_url: olderVerified.assets["release.json"],
    sha256: { [dmg]: dmgDigest },
  });
  assert.equal(merged.assets[dmg], olderVerified.assets[dmg]);
  assert.equal(merged.asset_sizes[dmg], 10750743);
  assert.equal(merged.asset_sha256[dmg], dmgDigest);

  const macResolved = resolveDesktopPlatform(merged, "macos");
  assert.equal(macResolved.isFallback, true);
  assert.equal(macResolved.tag, "v0.172.1-next.0");
  assert.equal(macResolved.sha256sumsUrl, olderVerified.assets.SHA256SUMS);

  const linuxResolved = resolveDesktopPlatform(merged, "linux");
  assert.equal(linuxResolved.isFallback, false);
  assert.equal(linuxResolved.tag, "v0.174.0-next.0");
  assert.equal(linuxResolved.sha256sumsUrl, primary.assets.SHA256SUMS);
});

test("resolveDesktopPlatform never fabricates URLs for incomplete fallback metadata", () => {
  const incomplete = {
    immutable: true,
    tag: "v0.174.0-next.0",
    release_url:
      "https://github.com/veasel-labs/veasel/releases/tag/v0.174.0-next.0",
    desktop: {
      macos: {
        arch: "arm64",
        signed: false,
        tag: "v0.172.1-next.0",
        assets: ["veasel-desktop-0.172.1-next.0-mac-arm64.dmg"],
      },
    },
    assets: {
      SHA256SUMS:
        "https://github.com/veasel-labs/veasel/releases/download/v0.174.0-next.0/SHA256SUMS",
    },
  };
  const resolved = resolveDesktopPlatform(incomplete, "macos");
  assert.equal(resolved.isFallback, true);
  assert.equal(resolved.sha256sumsUrl, "");
  assert.equal(resolved.releaseUrl, "");
});
