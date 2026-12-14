import assert from "node:assert/strict";
import test from "node:test";
import { newestPreviewRelease, verifiedPreviewRelease } from "./releases.js";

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
