import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import {
  resolveTargetSlot,
  syncScreenshots,
  validateManifest,
} from "../../scripts/sync-screenshots.mjs";

const execFileAsync = promisify(execFile);
const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const syncScriptPath = path.join(repoRoot, "scripts/sync-screenshots.mjs");

// Minimal valid 1x1 transparent PNG bytes.
const SAMPLE_PNG_HEADER = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c489" +
    "0000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082",
  "hex",
);

function makePngBytes(label) {
  return Buffer.concat([SAMPLE_PNG_HEADER, Buffer.from(`:${label}`, "utf8")]);
}

function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

async function createTempWorkspace() {
  const dir = await mkdtemp(path.join(os.tmpdir(), "veasel-sync-shots-"));
  const fixtureDir = path.join(dir, "fixture");
  const targetRoot = path.join(dir, "repo");
  const outDir = path.join(targetRoot, "public/screenshots");
  const srcDir = path.join(targetRoot, "src/components");
  const manifestOut = path.join(
    targetRoot,
    "src/data/screenshots-manifest.json",
  );
  await Promise.all([
    mkdir(fixtureDir, { recursive: true }),
    mkdir(outDir, { recursive: true }),
    mkdir(srcDir, { recursive: true }),
    mkdir(path.dirname(manifestOut), { recursive: true }),
  ]);
  return { dir, fixtureDir, targetRoot, outDir, srcDir, manifestOut };
}

async function startHttpFixtureServer(handler) {
  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address === "object");
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

describe("screenshots manifest validation and slot mapping", () => {
  it("maps canonical names, short aliases, and light/dark variants cleanly", () => {
    assert.equal(
      resolveTargetSlot("desktop-focus-session.png"),
      "desktop-focus-session",
    );
    assert.equal(resolveTargetSlot("focus.png"), "desktop-focus-session");
    assert.equal(resolveTargetSlot("setup.png"), "desktop-focus-setup");
    assert.equal(resolveTargetSlot("code-ide.png"), "desktop-code");
    assert.equal(
      resolveTargetSlot("mission-control.png"),
      "desktop-mission-control",
    );
    assert.equal(resolveTargetSlot("cozy.png"), "desktop-world-cozy");
    assert.equal(resolveTargetSlot("cyberpunk.png"), "desktop-world-cyberpunk");
    assert.equal(resolveTargetSlot("interior.png"), "desktop-world-interior");
    assert.equal(resolveTargetSlot("providers.png"), "desktop-providers");
    assert.equal(resolveTargetSlot("tui.png"), "tui-obsidian");
    assert.equal(resolveTargetSlot("tui-obsidian.png"), "tui-obsidian");
    assert.equal(
      resolveTargetSlot("focus-light.png"),
      "desktop-focus-session-light",
    );
    assert.equal(resolveTargetSlot("code-light.png"), "desktop-code-light");
    assert.equal(resolveTargetSlot("tui-light.png"), "tui-obsidian-light");
    assert.equal(
      resolveTargetSlot("desktop-code-obsidian.png"),
      "desktop-code",
    );
    assert.equal(
      resolveTargetSlot("desktop-focus-obsidian.png"),
      "desktop-focus-session",
    );
    assert.equal(
      resolveTargetSlot("desktop-focus-daylight.png"),
      "desktop-focus-daylight",
    );
    assert.equal(
      resolveTargetSlot("desktop-mission-control-obsidian.png"),
      "desktop-mission-control",
    );
    assert.equal(
      resolveTargetSlot("desktop-providers-obsidian.png"),
      "desktop-providers",
    );
    assert.equal(
      resolveTargetSlot("desktop-world-obsidian.png"),
      "desktop-world-obsidian",
    );
  });

  it("validates required manifest fields and rejects malformed or unsafe entries", () => {
    const valid = validateManifest({
      commit_sha: "abcdef1234567890abcdef1234567890abcdef12",
      captured_at: "2026-12-15T04:00:00Z",
      files: [
        {
          name: "desktop-focus-session.png",
          sha256: "a".repeat(64),
          width: 2880,
          height: 1800,
        },
      ],
    });
    assert.equal(valid.files[0].slot, "desktop-focus-session");
    assert.equal(valid.files[0].targetName, "desktop-focus-session.png");

    assert.throws(() =>
      validateManifest({
        commit_sha: "not-a-sha",
        captured_at: "2026-12-15T04:00:00Z",
        files: [
          {
            name: "focus.png",
            sha256: "a".repeat(64),
            width: 2880,
            height: 1800,
          },
        ],
      }),
    );

    assert.throws(() =>
      validateManifest({
        commit_sha: "abcdef1",
        captured_at: "not-a-date",
        files: [
          {
            name: "focus.png",
            sha256: "a".repeat(64),
            width: 2880,
            height: 1800,
          },
        ],
      }),
    );

    assert.throws(() =>
      validateManifest({
        commit_sha: "abcdef1",
        captured_at: "2026-12-15T04:00:00Z",
        files: [],
      }),
    );

    assert.throws(() =>
      validateManifest({
        commit_sha: "abcdef1",
        captured_at: "2026-12-15T04:00:00Z",
        files: [
          {
            name: "../escape.png",
            sha256: "a".repeat(64),
            width: 2880,
            height: 1800,
          },
        ],
      }),
    );

    assert.throws(() =>
      validateManifest({
        commit_sha: "abcdef1",
        captured_at: "2026-12-15T04:00:00Z",
        files: [
          {
            name: "focus.svg",
            sha256: "a".repeat(64),
            width: 2880,
            height: 1800,
          },
        ],
      }),
    );

    assert.throws(() =>
      validateManifest({
        commit_sha: "abcdef1",
        captured_at: "2026-12-15T04:00:00Z",
        files: [
          {
            name: "focus.png",
            sha256: "a".repeat(64),
            width: 2880,
            height: 1800,
          },
          {
            name: "desktop-focus-session.png",
            sha256: "b".repeat(64),
            width: 2880,
            height: 1800,
          },
        ],
      }),
    );
  });
});

describe("syncScreenshots fail-closed verification and idempotent sync", () => {
  it("rejects corrupted PNGs fail-closed without overwriting existing files or manifest", async () => {
    const ws = await createTempWorkspace();
    try {
      const existingFocus = Buffer.from("legacy-focus-webp");
      const existingCode = Buffer.from("legacy-code-webp");
      const existingManifest = JSON.stringify(
        { commit_sha: null, captured_at: null, files: [] },
        null,
        2,
      );
      await writeFile(
        path.join(ws.outDir, "desktop-focus-session.webp"),
        existingFocus,
      );
      await writeFile(path.join(ws.outDir, "desktop-code.webp"), existingCode);
      await writeFile(ws.manifestOut, existingManifest);

      const goodFocus = makePngBytes("focus-v2");
      const expectedCode = makePngBytes("code-v2");
      const tamperedCode = makePngBytes("code-tampered");

      await writeFile(path.join(ws.fixtureDir, "focus.png"), goodFocus);
      await writeFile(path.join(ws.fixtureDir, "code.png"), tamperedCode);
      await writeFile(
        path.join(ws.fixtureDir, "screenshots-manifest.json"),
        JSON.stringify({
          commit_sha: "1234567890abcdef1234567890abcdef12345678",
          captured_at: "2026-12-15T04:10:00Z",
          files: [
            {
              name: "focus.png",
              sha256: sha256(goodFocus),
              width: 2880,
              height: 1800,
            },
            {
              name: "code.png",
              sha256: sha256(expectedCode),
              width: 2880,
              height: 1800,
            },
          ],
        }),
      );

      await assert.rejects(
        syncScreenshots({
          manifestDir: ws.fixtureDir,
          repoRoot: ws.targetRoot,
          outDir: ws.outDir,
          manifestOut: ws.manifestOut,
        }),
        /SHA-256 mismatch for code\.png/,
      );

      const filesAfter = (await readdir(ws.outDir)).sort();
      assert.deepEqual(filesAfter, [
        "desktop-code.webp",
        "desktop-focus-session.webp",
      ]);
      assert.deepEqual(
        await readFile(path.join(ws.outDir, "desktop-focus-session.webp")),
        existingFocus,
      );
      assert.deepEqual(
        await readFile(path.join(ws.outDir, "desktop-code.webp")),
        existingCode,
      );
      assert.equal(await readFile(ws.manifestOut, "utf8"), existingManifest);
    } finally {
      await rm(ws.dir, { recursive: true, force: true });
    }
  });

  it("syncs verified PNGs, replaces superseded legacy WebPs, preserves still-referenced slots, and is idempotent", async () => {
    const ws = await createTempWorkspace();
    try {
      await writeFile(
        path.join(ws.srcDir, "Stage.astro"),
        `resolveScreenshot("desktop-focus-session", basePath)\nresolveScreenshot("desktop-world-interior", basePath)\n`,
      );
      await writeFile(
        path.join(ws.outDir, "desktop-focus-session.webp"),
        Buffer.from("old-focus-webp"),
      );
      await writeFile(
        path.join(ws.outDir, "desktop-world-interior.webp"),
        Buffer.from("kept-interior-webp"),
      );
      await writeFile(
        path.join(ws.outDir, "unused-legacy-shot.webp"),
        Buffer.from("orphan-webp"),
      );

      const focusBytes = makePngBytes("focus-fresh");
      const tuiBytes = makePngBytes("tui-fresh");
      const commitSha = "fedcba9876543210fedcba9876543210fedcba98";
      const capturedAt = "2026-12-15T04:20:00Z";

      await writeFile(path.join(ws.fixtureDir, "focus.png"), focusBytes);
      await writeFile(path.join(ws.fixtureDir, "tui.png"), tuiBytes);
      await writeFile(
        path.join(ws.fixtureDir, "screenshots-manifest.json"),
        JSON.stringify({
          commit_sha: commitSha,
          captured_at: capturedAt,
          files: [
            {
              name: "focus.png",
              sha256: sha256(focusBytes),
              width: 2880,
              height: 1800,
            },
            {
              name: "tui.png",
              sha256: sha256(tuiBytes),
              width: 1920,
              height: 1200,
            },
          ],
        }),
      );

      const { stdout: firstStdout } = await execFileAsync(process.execPath, [
        syncScriptPath,
        "--manifest-dir",
        ws.fixtureDir,
        "--repo-root",
        ws.targetRoot,
        "--out-dir",
        ws.outDir,
        "--manifest-out",
        ws.manifestOut,
      ]);
      assert.match(firstStdout, /Synced 2 verified screenshot/);

      const syncedFiles = (await readdir(ws.outDir)).sort();
      assert.deepEqual(syncedFiles, [
        "desktop-focus-session.png",
        "desktop-world-interior.webp",
        "tui-obsidian.png",
      ]);
      assert.deepEqual(
        await readFile(path.join(ws.outDir, "desktop-focus-session.png")),
        focusBytes,
      );
      assert.deepEqual(
        await readFile(path.join(ws.outDir, "tui-obsidian.png")),
        tuiBytes,
      );

      const firstManifestText = await readFile(ws.manifestOut, "utf8");
      const parsedManifest = JSON.parse(firstManifestText);
      assert.equal(parsedManifest.commit_sha, commitSha);
      assert.equal(parsedManifest.captured_at, capturedAt);
      assert.deepEqual(parsedManifest.files, [
        {
          slot: "desktop-focus-session",
          name: "desktop-focus-session.png",
          sha256: sha256(focusBytes),
          width: 2880,
          height: 1800,
        },
        {
          slot: "tui-obsidian",
          name: "tui-obsidian.png",
          sha256: sha256(tuiBytes),
          width: 1920,
          height: 1200,
        },
      ]);

      const secondRun = await syncScreenshots({
        manifestDir: ws.fixtureDir,
        repoRoot: ws.targetRoot,
        outDir: ws.outDir,
        manifestOut: ws.manifestOut,
      });
      assert.equal(secondRun.status, "up_to_date");
      assert.equal(secondRun.synced, false);
      assert.equal(await readFile(ws.manifestOut, "utf8"), firstManifestText);
    } finally {
      await rm(ws.dir, { recursive: true, force: true });
    }
  });

  it("exits 0 with informative notice when screenshots-latest release does not exist yet (404)", async () => {
    const ws = await createTempWorkspace();
    const server = await startHttpFixtureServer((_req, res) => {
      res.writeHead(404);
      res.end("Not Found");
    });

    try {
      const { stdout, stderr } = await execFileAsync(process.execPath, [
        syncScriptPath,
        "--base-url",
        server.baseUrl,
        "--repo-root",
        ws.targetRoot,
        "--out-dir",
        ws.outDir,
        "--manifest-out",
        ws.manifestOut,
      ]);
      assert.match(stdout, /No screenshots-latest release found yet/);
      assert.equal(stderr, "");
      assert.deepEqual(await readdir(ws.outDir), []);
    } finally {
      await server.close();
      await rm(ws.dir, { recursive: true, force: true });
    }
  });

  it("verifies remote HTTP downloads fail-closed before overwriting", async () => {
    const ws = await createTempWorkspace();
    const focusBytes = makePngBytes("remote-focus");
    const manifest = {
      commit_sha: "0123456789abcdef0123456789abcdef01234567",
      captured_at: "2026-12-15T04:30:00Z",
      files: [
        {
          name: "desktop-focus-session.png",
          sha256: sha256(focusBytes),
          width: 2880,
          height: 1800,
        },
      ],
    };

    const server = await startHttpFixtureServer((req, res) => {
      if (req.url === "/screenshots-manifest.json") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(manifest));
        return;
      }
      if (req.url === "/desktop-focus-session.png") {
        res.writeHead(200, { "Content-Type": "image/png" });
        res.end(focusBytes);
        return;
      }
      res.writeHead(404);
      res.end("Not Found");
    });

    try {
      const result = await syncScreenshots({
        baseUrl: server.baseUrl,
        repoRoot: ws.targetRoot,
        outDir: ws.outDir,
        manifestOut: ws.manifestOut,
      });
      assert.equal(result.status, "updated");
      assert.equal(result.synced, true);
      assert.deepEqual(
        await readFile(path.join(ws.outDir, "desktop-focus-session.png")),
        focusBytes,
      );
    } finally {
      await server.close();
      await rm(ws.dir, { recursive: true, force: true });
    }
  });

  it("supports live screenshots[] + filename schema without touching public/world-art", async () => {
    const ws = await createTempWorkspace();
    const worldArtDir = path.join(ws.targetRoot, "public/world-art");
    await mkdir(worldArtDir, { recursive: true });
    await writeFile(
      path.join(worldArtDir, "village.webp"),
      Buffer.from("hd2d"),
    );
    await writeFile(
      path.join(ws.srcDir, "Stage.astro"),
      [
        'resolveScreenshot("desktop-focus-session", basePath)',
        'resolveScreenshot("desktop-focus-setup", basePath)',
        'resolveScreenshot("desktop-code", basePath)',
        'resolveScreenshot("desktop-mission-control", basePath)',
        'resolveScreenshot("desktop-providers", basePath)',
        'resolveScreenshot("tui-obsidian", basePath)',
      ].join("\n"),
    );
    await writeFile(
      path.join(ws.outDir, "desktop-focus-setup.webp"),
      Buffer.from("kept-setup"),
    );
    await writeFile(
      path.join(ws.outDir, "desktop-code.webp"),
      Buffer.from("superseded-code"),
    );

    const liveFixtures = [
      ["desktop-code-obsidian.png", 2880, 1800],
      ["desktop-focus-daylight.png", 2880, 1800],
      ["desktop-focus-obsidian.png", 2880, 1800],
      ["desktop-mission-control-obsidian.png", 2880, 1800],
      ["desktop-providers-obsidian.png", 2880, 1800],
      ["desktop-world-obsidian.png", 2880, 1800],
      ["tui-obsidian.png", 2400, 1360],
    ];

    const screenshots = [];
    for (const [filename, width, height] of liveFixtures) {
      const bytes = makePngBytes(filename);
      await writeFile(path.join(ws.fixtureDir, filename), bytes);
      screenshots.push({
        filename,
        surface: filename.startsWith("tui-") ? "tui" : "desktop",
        theme: filename.includes("daylight") ? "daylight" : "obsidian",
        width,
        height,
        bytes: bytes.byteLength,
        sha256: sha256(bytes),
      });
    }

    await writeFile(
      path.join(ws.fixtureDir, "screenshots-manifest.json"),
      JSON.stringify({
        schema_version: 1,
        commit_sha: "8ccfc8b2d58b5929e402781f6b3238ee45983fa9",
        version: "1.47.5",
        captured_at: "2026-12-15T05:46:11Z",
        count: screenshots.length,
        screenshots,
      }),
    );

    try {
      const result = await syncScreenshots({
        manifestDir: ws.fixtureDir,
        repoRoot: ws.targetRoot,
        outDir: ws.outDir,
        manifestOut: ws.manifestOut,
      });
      assert.equal(result.status, "updated");
      assert.equal(result.synced, true);
      assert.deepEqual((await readdir(ws.outDir)).sort(), [
        "desktop-code.png",
        "desktop-focus-daylight.png",
        "desktop-focus-session.png",
        "desktop-focus-setup.webp",
        "desktop-mission-control.png",
        "desktop-providers.png",
        "desktop-world-obsidian.png",
        "tui-obsidian.png",
      ]);
      assert.deepEqual(await readdir(worldArtDir), ["village.webp"]);
      const written = JSON.parse(await readFile(ws.manifestOut, "utf8"));
      assert.equal(written.files.length, 7);
      assert.equal(written.files[0].slot, "desktop-code");
      assert.equal(written.files[0].name, "desktop-code.png");
    } finally {
      await rm(ws.dir, { recursive: true, force: true });
    }
  });

  it("ignores upstream E2E audit captures, deduplicates canonical aliases, and preserves local-only referenced PNG slots", async () => {
    const ws = await createTempWorkspace();
    const localAutoBytes = makePngBytes("local-focus-auto");
    await writeFile(
      path.join(ws.srcDir, "Stage.astro"),
      [
        'resolveScreenshot("desktop-code", basePath)',
        'resolveScreenshot("desktop-assistant", basePath)',
        'resolveScreenshot("desktop-ops-board", basePath)',
        'resolveScreenshot("desktop-focus-auto", basePath)',
      ].join("\n"),
    );
    await writeFile(
      path.join(ws.outDir, "desktop-focus-auto.png"),
      localAutoBytes,
    );
    await writeFile(
      ws.manifestOut,
      JSON.stringify({
        commit_sha: "1111111111111111111111111111111111111111",
        captured_at: "2026-12-20T00:00:00Z",
        files: [
          {
            slot: "desktop-focus-auto",
            name: "desktop-focus-auto.png",
            sha256: sha256(localAutoBytes),
            width: 2880,
            height: 1800,
          },
        ],
      }),
    );

    const codeCanonical = makePngBytes("canonical-code");
    const codeAlias = makePngBytes("alias-code-obsidian");
    const auditCapture = makePngBytes("audit-01");
    const assistantBytes = makePngBytes("assistant-drawer");
    const boardBytes = makePngBytes("mission-control-board");

    const fixtures = [
      ["01-focus-new-session-dark.png", auditCapture],
      ["desktop-code-obsidian.png", codeAlias],
      ["desktop-code.png", codeCanonical],
      ["assistant-drawer.png", assistantBytes],
      ["mission-control-board.png", boardBytes],
    ];
    const screenshots = [];
    for (const [filename, bytes] of fixtures) {
      await writeFile(path.join(ws.fixtureDir, filename), bytes);
      screenshots.push({
        filename,
        surface: "desktop",
        theme: "obsidian",
        width: 2880,
        height: 1800,
        bytes: bytes.byteLength,
        sha256: sha256(bytes),
      });
    }
    await writeFile(
      path.join(ws.fixtureDir, "screenshots-manifest.json"),
      JSON.stringify({
        schema_version: 1,
        commit_sha: "2f687744a5be4e534d92b2013eef5055e0345315",
        version: "1.47.5",
        captured_at: "2026-12-24T04:32:59Z",
        count: screenshots.length,
        screenshots,
      }),
    );

    try {
      const first = await syncScreenshots({
        manifestDir: ws.fixtureDir,
        repoRoot: ws.targetRoot,
        outDir: ws.outDir,
        manifestOut: ws.manifestOut,
      });
      assert.equal(first.status, "updated");
      assert.deepEqual((await readdir(ws.outDir)).sort(), [
        "desktop-assistant.png",
        "desktop-code.png",
        "desktop-focus-auto.png",
        "desktop-ops-board.png",
      ]);
      assert.deepEqual(
        await readFile(path.join(ws.outDir, "desktop-code.png")),
        codeCanonical,
      );
      const written = JSON.parse(await readFile(ws.manifestOut, "utf8"));
      assert.deepEqual(
        written.files.map((entry) => entry.slot),
        [
          "desktop-code",
          "desktop-assistant",
          "desktop-ops-board",
          "desktop-focus-auto",
        ],
      );

      const second = await syncScreenshots({
        manifestDir: ws.fixtureDir,
        repoRoot: ws.targetRoot,
        outDir: ws.outDir,
        manifestOut: ws.manifestOut,
      });
      assert.equal(second.status, "up_to_date");
      assert.equal(second.synced, false);
    } finally {
      await rm(ws.dir, { recursive: true, force: true });
    }
  });
});
