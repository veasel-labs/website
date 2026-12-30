import assert from "node:assert/strict";
import test from "node:test";
import {
  findVerifiedPreviewAdvance,
  resolveVerifiedDesktopFallbacks,
} from "./release-refresh.js";

function release(tag) {
  const names = [
    "SHA256SUMS",
    "release.json",
    "veasel-Linux.tar.gz",
    "veasel-macOS.tar.gz",
    "veasel-Windows.zip",
  ];
  return {
    tag_name: tag,
    prerelease: true,
    draft: false,
    immutable: true,
    assets: names.map((name) => ({
      name,
      digest: `sha256:${"a".repeat(64)}`,
    })),
  };
}

test("keeps the baseline when candidates are older or there is nothing newer", async () => {
  let verificationCalls = 0;
  const verify = async () => {
    verificationCalls += 1;
    throw new Error("should not verify an old release");
  };

  assert.equal(
    await findVerifiedPreviewAdvance(
      [release("v0.103.1-next.0")],
      "v0.103.2-next.0",
      verify,
    ),
    null,
  );
  assert.equal(
    await findVerifiedPreviewAdvance([], "v0.103.2-next.0", verify),
    null,
  );
  assert.equal(verificationCalls, 0);
});

test("advances to a verified newer candidate", async () => {
  const older = release("v0.103.3-next.0");
  const newest = release("v0.104.0-next.0");
  const selected = await findVerifiedPreviewAdvance(
    [older, newest],
    "v0.103.2-next.0",
    async (candidate) => ({ tag: candidate.tag_name }),
  );

  assert.deepEqual(selected, { tag: "v0.104.0-next.0" });
});

test("fails when every newer candidate fails verification", async () => {
  await assert.rejects(
    findVerifiedPreviewAdvance(
      [release("v0.103.3-next.0"), release("v0.104.0-next.0")],
      "v0.103.2-next.0",
      async (candidate) => {
        throw new Error(`invalid ${candidate.tag_name}`);
      },
    ),
    (error) =>
      error instanceof AggregateError &&
      error.errors.length === 2 &&
      /all 2 preview releases newer than v0\.103\.2-next\.0/.test(
        error.message,
      ),
  );
});

test("resolveVerifiedDesktopFallbacks skips verification when all desktop platforms exist", async () => {
  let calls = 0;
  const primary = {
    immutable: true,
    tag: "v0.174.0-next.0",
    desktop: {
      linux: { arch: "x86_64", signed: false, assets: ["a.AppImage"] },
      macos: { arch: "arm64", signed: false, assets: ["b.dmg"] },
      windows: { arch: "x86_64", signed: false, assets: ["c.exe"] },
    },
    assets: {},
  };
  const result = await resolveVerifiedDesktopFallbacks(
    primary,
    [release("v0.173.0-next.0")],
    async () => {
      calls += 1;
      return null;
    },
  );
  assert.equal(result, primary);
  assert.equal(calls, 0);
});

test("resolveVerifiedDesktopFallbacks fills missing macOS from newest valid older release", async () => {
  const dmg = "veasel-desktop-0.172.1-next.0-mac-arm64.dmg";
  const primary = {
    immutable: true,
    tag: "v0.174.0-next.0",
    release_url:
      "https://github.com/veasel-labs/veasel/releases/tag/v0.174.0-next.0",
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
  };
  const rejected = [];
  const calls = [];
  const result = await resolveVerifiedDesktopFallbacks(
    primary,
    [
      release("v0.174.0-next.0"),
      release("v0.173.0-next.0"),
      release("v0.172.2-next.0"),
      release("v0.172.1-next.0"),
      release("v0.172.0-next.0"),
    ],
    async (candidate) => {
      calls.push(candidate.tag_name);
      if (candidate.tag_name === "v0.173.0-next.0") {
        throw new Error("corrupt manifest");
      }
      if (candidate.tag_name === "v0.172.2-next.0") {
        return {
          immutable: true,
          tag: candidate.tag_name,
          desktop: {
            linux: { arch: "x86_64", signed: false, assets: ["l.AppImage"] },
          },
          assets: { "l.AppImage": "https://example.invalid/l.AppImage" },
        };
      }
      if (candidate.tag_name === "v0.172.1-next.0") {
        return {
          immutable: true,
          tag: candidate.tag_name,
          release_url: `https://github.com/veasel-labs/veasel/releases/tag/${candidate.tag_name}`,
          source_commit: "c".repeat(40),
          desktop: {
            macos: { arch: "arm64", signed: false, assets: [dmg] },
          },
          assets: {
            SHA256SUMS: `https://github.com/veasel-labs/veasel/releases/download/${candidate.tag_name}/SHA256SUMS`,
            "release.json": `https://github.com/veasel-labs/veasel/releases/download/${candidate.tag_name}/release.json`,
            [dmg]: `https://github.com/veasel-labs/veasel/releases/download/${candidate.tag_name}/${dmg}`,
          },
          asset_sizes: { [dmg]: 10750743 },
          asset_sha256: { [dmg]: "d".repeat(64) },
        };
      }
      throw new Error("should stop once macos is resolved");
    },
    (candidate) => rejected.push(candidate.tag_name),
  );

  assert.deepEqual(calls, [
    "v0.173.0-next.0",
    "v0.172.2-next.0",
    "v0.172.1-next.0",
  ]);
  assert.deepEqual(rejected, ["v0.173.0-next.0"]);
  assert.equal(result.desktop.macos.tag, "v0.172.1-next.0");
  assert.equal(result.asset_sizes[dmg], 10750743);
  assert.equal(result.desktop.macos.sha256[dmg], "d".repeat(64));
});
