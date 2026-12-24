import { createHash } from "node:crypto";
import {
  mkdir,
  readdir,
  readFile,
  realpath,
  rename,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

export const DEFAULT_BASE_URL =
  "https://github.com/veasel-labs/veasel/releases/download/screenshots-latest";
export const MANIFEST_FILENAME = "screenshots-manifest.json";
const MAX_MANIFEST_BYTES = 1_000_000;
const MAX_IMAGE_BYTES = 25_000_000;
const FETCH_TIMEOUT_MS = 30_000;

const SAFE_BASENAME_RE = /^[a-zA-Z0-9._-]+$/;
const COMMIT_SHA_RE = /^[0-9a-f]{7,64}$/i;
const SHA256_RE = /^[0-9a-f]{64}$/i;
const CANONICAL_SLOT_RE = /^(?:desktop|tui)-[a-z0-9-]+$/;
const ALLOWED_EXTENSIONS = new Set([".png", ".webp"]);

export const SLOT_ALIASES = Object.freeze({
  "desktop-focus-session": "desktop-focus-session",
  "focus-session": "desktop-focus-session",
  focus: "desktop-focus-session",
  "desktop-focus": "desktop-focus-session",
  "desktop-focus-obsidian": "desktop-focus-session",
  "focus-obsidian": "desktop-focus-session",
  "desktop-focus-daylight": "desktop-focus-daylight",
  "focus-daylight": "desktop-focus-daylight",
  "desktop-focus-session-light": "desktop-focus-session-light",
  "focus-session-light": "desktop-focus-session-light",
  "focus-light": "desktop-focus-session-light",
  "desktop-focus-session-dark": "desktop-focus-session-dark",
  "focus-session-dark": "desktop-focus-session-dark",
  "focus-dark": "desktop-focus-session-dark",
  "desktop-focus-setup": "desktop-focus-setup",
  "focus-setup": "desktop-focus-setup",
  setup: "desktop-focus-setup",
  composer: "desktop-focus-setup",
  "focus-composer": "desktop-focus-setup",
  "desktop-composer": "desktop-focus-setup",
  "desktop-code": "desktop-code",
  "desktop-code-obsidian": "desktop-code",
  "code-obsidian": "desktop-code",
  code: "desktop-code",
  "code-ide": "desktop-code",
  "desktop-code-ide": "desktop-code",
  ide: "desktop-code",
  "desktop-ide": "desktop-code",
  "desktop-code-light": "desktop-code-light",
  "code-light": "desktop-code-light",
  "desktop-code-dark": "desktop-code-dark",
  "code-dark": "desktop-code-dark",
  "desktop-mission-control": "desktop-mission-control",
  "desktop-mission-control-obsidian": "desktop-mission-control",
  "mission-control-obsidian": "desktop-mission-control",
  "mission-control": "desktop-mission-control",
  mission: "desktop-mission-control",
  "desktop-mission-control-light": "desktop-mission-control-light",
  "mission-control-light": "desktop-mission-control-light",
  "desktop-mission-control-dark": "desktop-mission-control-dark",
  "mission-control-dark": "desktop-mission-control-dark",
  "desktop-world-cozy": "desktop-world-cozy",
  "world-cozy": "desktop-world-cozy",
  cozy: "desktop-world-cozy",
  "cozy-valley": "desktop-world-cozy",
  "desktop-cozy": "desktop-world-cozy",
  "desktop-world-cyberpunk": "desktop-world-cyberpunk",
  "world-cyberpunk": "desktop-world-cyberpunk",
  cyberpunk: "desktop-world-cyberpunk",
  "cyberpunk-city": "desktop-world-cyberpunk",
  "desktop-cyberpunk": "desktop-world-cyberpunk",
  "desktop-world-interior": "desktop-world-interior",
  "world-interior": "desktop-world-interior",
  interior: "desktop-world-interior",
  "cottage-interior": "desktop-world-interior",
  "desktop-interior": "desktop-world-interior",
  "desktop-world-obsidian": "desktop-world-obsidian",
  "world-obsidian": "desktop-world-obsidian",
  "desktop-providers": "desktop-providers",
  "desktop-providers-obsidian": "desktop-providers",
  "providers-obsidian": "desktop-providers",
  providers: "desktop-providers",
  "desktop-providers-light": "desktop-providers-light",
  "providers-light": "desktop-providers-light",
  "desktop-providers-dark": "desktop-providers-dark",
  "providers-dark": "desktop-providers-dark",
  "assistant-drawer": "desktop-assistant",
  "desktop-assistant": "desktop-assistant",
  "command-palette": "desktop-command-palette",
  "desktop-command-palette": "desktop-command-palette",
  "focus-split-diff": "desktop-focus-split-diff",
  "desktop-focus-split-diff": "desktop-focus-split-diff",
  "focus-work-group": "desktop-focus-work-group",
  "desktop-focus-work-group": "desktop-focus-work-group",
  "mission-control-autopilots": "desktop-autopilots",
  "desktop-autopilots": "desktop-autopilots",
  "mission-control-board": "desktop-ops-board",
  "desktop-ops-board": "desktop-ops-board",
  "mission-control-sharing": "desktop-sharing-nodes",
  "desktop-sharing-nodes": "desktop-sharing-nodes",
  "project-workbench": "desktop-project-workbench",
  "desktop-project-workbench": "desktop-project-workbench",
  "tui-obsidian": "tui-obsidian",
  tui: "tui-obsidian",
  "obsidian-tui": "tui-obsidian",
  terminal: "tui-obsidian",
  "tui-home": "tui-obsidian",
  "tui-session": "tui-obsidian",
  "tui-obsidian-light": "tui-obsidian-light",
  "tui-light": "tui-obsidian-light",
  "tui-obsidian-dark": "tui-obsidian-dark",
  "tui-dark": "tui-obsidian-dark",
});

export function sha256Hex(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

export function resolveTargetSlot(rawName, explicitSlot) {
  const candidate = (
    explicitSlot ?? path.basename(rawName, path.extname(rawName))
  )
    .trim()
    .toLowerCase();
  if (Object.hasOwn(SLOT_ALIASES, candidate)) {
    return SLOT_ALIASES[candidate];
  }
  if (CANONICAL_SLOT_RE.test(candidate)) {
    return candidate;
  }
  throw new Error(
    `Unsupported screenshot slot "${candidate}" for "${rawName}"`,
  );
}

function tryResolveTargetSlot(rawName, explicitSlot) {
  try {
    return resolveTargetSlot(rawName, explicitSlot);
  } catch {
    return null;
  }
}

function slotCandidatePrecedence(rawName, slot) {
  const stem = path
    .basename(rawName, path.extname(rawName))
    .trim()
    .toLowerCase();
  if (stem === slot) return 3;
  if (stem.startsWith("desktop-") || stem.startsWith("tui-")) return 2;
  return 1;
}

function assertSafeFilename(name) {
  if (typeof name !== "string" || name.length === 0) {
    throw new Error("Manifest file entry is missing a valid name");
  }
  if (
    name.includes("/") ||
    name.includes("\\") ||
    name.includes("..") ||
    !SAFE_BASENAME_RE.test(name)
  ) {
    throw new Error(`Unsafe screenshot filename: ${JSON.stringify(name)}`);
  }
  const ext = path.extname(name).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new Error(
      `Unsupported screenshot extension for ${JSON.stringify(name)}; expected .png or .webp`,
    );
  }
  return ext;
}

export function validateManifest(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("screenshots-manifest.json must be a JSON object");
  }
  if (
    typeof raw.commit_sha !== "string" ||
    !COMMIT_SHA_RE.test(raw.commit_sha)
  ) {
    throw new Error("Manifest commit_sha must be a 7-64 character hex SHA");
  }
  if (
    typeof raw.captured_at !== "string" ||
    raw.captured_at.trim().length === 0 ||
    Number.isNaN(Date.parse(raw.captured_at))
  ) {
    throw new Error("Manifest captured_at must be a valid ISO timestamp");
  }
  const isUpstreamBundle =
    !Object.hasOwn(raw, "files") && Object.hasOwn(raw, "screenshots");
  const rawEntries = isUpstreamBundle ? raw.screenshots : raw.files;
  if (!Array.isArray(rawEntries) || rawEntries.length === 0) {
    throw new Error("Manifest files/screenshots must be a non-empty array");
  }

  const seenSlots = new Set();
  const seenTargets = new Set();
  const selectedBySlot = new Map();
  const normalizedFiles = [];

  for (let index = 0; index < rawEntries.length; index += 1) {
    const entry = rawEntries[index];
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      throw new Error(`Manifest files[${index}] must be an object`);
    }
    const entryName = Object.hasOwn(entry, "name")
      ? entry.name
      : entry.filename;
    const ext = assertSafeFilename(entryName);
    if (typeof entry.sha256 !== "string" || !SHA256_RE.test(entry.sha256)) {
      throw new Error(
        `Manifest files[${index}] (${entryName}) has invalid sha256`,
      );
    }
    if (
      !Number.isInteger(entry.width) ||
      entry.width <= 0 ||
      entry.width > 32768
    ) {
      throw new Error(
        `Manifest files[${index}] (${entryName}) has invalid width`,
      );
    }
    if (
      !Number.isInteger(entry.height) ||
      entry.height <= 0 ||
      entry.height > 32768
    ) {
      throw new Error(
        `Manifest files[${index}] (${entryName}) has invalid height`,
      );
    }
    if (
      entry.slot !== undefined &&
      (typeof entry.slot !== "string" || entry.slot.trim().length === 0)
    ) {
      throw new Error(
        `Manifest files[${index}] (${entryName}) has invalid slot`,
      );
    }

    const slot = isUpstreamBundle
      ? tryResolveTargetSlot(entryName, entry.slot)
      : resolveTargetSlot(entryName, entry.slot);
    if (!slot) {
      // Upstream Veasel release bundles also carry internal E2E audit captures
      // (such as numbered 01-focus-new-session-dark.png files) that are not
      // mapped to public website slots.
      continue;
    }

    const targetName = `${slot}${ext}`;
    const candidateRecord = {
      slot,
      sourceName: entryName,
      targetName,
      sha256: entry.sha256.toLowerCase(),
      width: entry.width,
      height: entry.height,
    };

    if (isUpstreamBundle) {
      const existingChoice = selectedBySlot.get(slot);
      if (existingChoice) {
        const currentScore = slotCandidatePrecedence(entryName, slot);
        const existingScore = slotCandidatePrecedence(
          existingChoice.record.sourceName,
          slot,
        );
        if (currentScore > existingScore) {
          normalizedFiles[existingChoice.position] = candidateRecord;
          selectedBySlot.set(slot, {
            position: existingChoice.position,
            record: candidateRecord,
          });
        }
        continue;
      }
      selectedBySlot.set(slot, {
        position: normalizedFiles.length,
        record: candidateRecord,
      });
      normalizedFiles.push(candidateRecord);
      continue;
    }

    if (seenSlots.has(slot)) {
      throw new Error(`Duplicate screenshot slot in manifest: ${slot}`);
    }
    if (seenTargets.has(targetName)) {
      throw new Error(`Duplicate target filename in manifest: ${targetName}`);
    }
    seenSlots.add(slot);
    seenTargets.add(targetName);
    normalizedFiles.push(candidateRecord);
  }

  if (normalizedFiles.length === 0) {
    throw new Error("Manifest contains no supported website screenshot slots");
  }

  return {
    commit_sha: raw.commit_sha.toLowerCase(),
    captured_at: raw.captured_at,
    files: normalizedFiles,
  };
}

async function isRealPathInside(rootDir, candidatePath) {
  const [resolvedRoot, resolvedCandidate] = await Promise.all([
    realpath(rootDir),
    realpath(candidatePath),
  ]);
  const relative = path.relative(resolvedRoot, resolvedCandidate);
  return (
    relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative)
  );
}

async function readLocalSafe(baseDir, filename, maxBytes) {
  const resolvedDir = path.resolve(baseDir);
  const candidate = path.join(resolvedDir, filename);
  const info = await stat(candidate);
  if (!info.isFile()) {
    throw new Error(`Expected regular file at ${candidate}`);
  }
  if (!(await isRealPathInside(resolvedDir, candidate))) {
    throw new Error(`Refusing symlink escape outside ${resolvedDir}`);
  }
  if (info.size > maxBytes) {
    throw new Error(`Local file ${filename} exceeds size limit (${maxBytes})`);
  }
  return readFile(candidate);
}

async function fetchRemoteBytes(url, maxBytes, { allowNotFound = false } = {}) {
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  const parsed = new URL(url);
  const headers =
    parsed.hostname === "api.github.com" && token
      ? { Authorization: `Bearer ${token}` }
      : undefined;

  const response = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });

  if (allowNotFound && response.status === 404) {
    return { status: 404, bytes: null };
  }
  if (!response.ok) {
    throw new Error(`Upstream ${url} returned HTTP ${response.status}`);
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error(`Upstream ${url} returned an empty response body`);
  }

  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error(`Upstream ${url} exceeded size limit (${maxBytes})`);
    }
    chunks.push(Buffer.from(value));
  }
  return { status: response.status, bytes: Buffer.concat(chunks, total) };
}

async function isAlreadyUpToDate(manifestOut, outDir, validated) {
  let existing;
  try {
    existing = JSON.parse(await readFile(manifestOut, "utf8"));
  } catch {
    return false;
  }

  if (
    existing?.commit_sha !== validated.commit_sha ||
    existing?.captured_at !== validated.captured_at ||
    !Array.isArray(existing?.files) ||
    existing.files.length < validated.files.length
  ) {
    return false;
  }

  const existingBySlot = new Map(
    existing.files.map((entry) => [entry?.slot, entry]),
  );

  for (const expected of validated.files) {
    const current = existingBySlot.get(expected.slot);
    if (
      current?.slot !== expected.slot ||
      current?.name !== expected.targetName ||
      current?.sha256 !== expected.sha256 ||
      current?.width !== expected.width ||
      current?.height !== expected.height
    ) {
      return false;
    }
    try {
      const localBytes = await readFile(path.join(outDir, expected.targetName));
      if (sha256Hex(localBytes) !== expected.sha256) {
        return false;
      }
    } catch {
      return false;
    }
  }

  return true;
}

async function collectReferencedScreenshots(srcDir) {
  const referencedFilenames = new Set();
  const referencedSlots = new Set();

  async function walk(dir) {
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath);
        continue;
      }
      if (!/\.(?:astro|js|mjs|ts|tsx|md|mdx|json)$/i.test(entry.name)) {
        continue;
      }
      const content = await readFile(fullPath, "utf8");
      for (const match of content.matchAll(
        /\/screenshots\/([a-zA-Z0-9._-]+\.(?:png|webp))/g,
      )) {
        referencedFilenames.add(match[1]);
      }
      for (const match of content.matchAll(
        /resolveScreenshot\(\s*["']([a-z0-9-]+)["']/g,
      )) {
        referencedSlots.add(match[1]);
      }
    }
  }

  await walk(srcDir);
  return { referencedFilenames, referencedSlots };
}

function formatManifestJson(validated, preservedEntries = []) {
  const output = {
    commit_sha: validated.commit_sha,
    captured_at: validated.captured_at,
    files: [
      ...validated.files.map((entry) => ({
        slot: entry.slot,
        name: entry.targetName,
        sha256: entry.sha256,
        width: entry.width,
        height: entry.height,
      })),
      ...preservedEntries,
    ],
  };
  return `${JSON.stringify(output, null, 2)}\n`;
}

function logNotice(message) {
  if (process.env.GITHUB_ACTIONS === "true") {
    console.log(`::notice::${message}`);
  } else {
    console.log(message);
  }
}

export async function syncScreenshots(options = {}) {
  const defaultRoot = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "..",
  );
  const repoRoot = path.resolve(options.repoRoot ?? defaultRoot);
  const outDir = path.resolve(
    options.outDir ?? path.join(repoRoot, "public/screenshots"),
  );
  const manifestOut = path.resolve(
    options.manifestOut ??
      path.join(repoRoot, "src/data/screenshots-manifest.json"),
  );
  const manifestDir = options.manifestDir
    ? path.resolve(options.manifestDir)
    : null;
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  const force = Boolean(options.force);

  let manifestBytes;
  if (manifestDir) {
    manifestBytes = await readLocalSafe(
      manifestDir,
      MANIFEST_FILENAME,
      MAX_MANIFEST_BYTES,
    );
  } else {
    const manifestUrl = `${baseUrl}/${MANIFEST_FILENAME}`;
    const fetched = await fetchRemoteBytes(manifestUrl, MAX_MANIFEST_BYTES, {
      allowNotFound: true,
    });
    if (fetched.status === 404) {
      logNotice(
        `No screenshots-latest release found yet at ${manifestUrl}; skipping screenshot sync.`,
      );
      return { status: "missing_release", synced: false };
    }
    manifestBytes = fetched.bytes;
  }

  let parsedManifest;
  try {
    parsedManifest = JSON.parse(manifestBytes.toString("utf8"));
  } catch {
    throw new Error("screenshots-manifest.json is not valid JSON");
  }

  const validated = validateManifest(parsedManifest);

  if (!force && (await isAlreadyUpToDate(manifestOut, outDir, validated))) {
    console.log(
      `Screenshots already up to date (${validated.commit_sha.slice(0, 7)}, captured ${validated.captured_at}).`,
    );
    return {
      status: "up_to_date",
      synced: false,
      commit_sha: validated.commit_sha,
      captured_at: validated.captured_at,
    };
  }

  // Fail-closed stage: download and verify EVERY screenshot's SHA-256 digest
  // before writing any file into outDir or updating manifestOut.
  const verifiedPayloads = [];
  for (const entry of validated.files) {
    const bytes = manifestDir
      ? await readLocalSafe(manifestDir, entry.sourceName, MAX_IMAGE_BYTES)
      : (
          await fetchRemoteBytes(
            `${baseUrl}/${encodeURIComponent(entry.sourceName)}`,
            MAX_IMAGE_BYTES,
          )
        ).bytes;

    const actualSha = sha256Hex(bytes);
    if (actualSha !== entry.sha256) {
      throw new Error(
        `SHA-256 mismatch for ${entry.sourceName}: expected ${entry.sha256}, got ${actualSha}`,
      );
    }
    verifiedPayloads.push({ entry, bytes });
  }

  await mkdir(outDir, { recursive: true });
  await mkdir(path.dirname(manifestOut), { recursive: true });

  const writtenTargets = new Set();
  const writtenSlots = new Set();

  for (const { entry, bytes } of verifiedPayloads) {
    const targetPath = path.join(outDir, entry.targetName);
    const tempPath = path.join(
      outDir,
      `.${entry.targetName}.tmp-${process.pid}`,
    );
    await writeFile(tempPath, bytes, { mode: 0o644 });
    await rename(tempPath, targetPath);
    writtenTargets.add(entry.targetName);
    writtenSlots.add(entry.slot);
  }

  const { referencedFilenames, referencedSlots } =
    await collectReferencedScreenshots(path.join(repoRoot, "src"));
  const removedLegacyFiles = [];

  for (const existingName of await readdir(outDir)) {
    if (existingName.startsWith(".") || writtenTargets.has(existingName)) {
      continue;
    }
    const existingPath = path.join(outDir, existingName);
    const existingStat = await stat(existingPath);
    if (!existingStat.isFile()) continue;

    const existingSlot = path.basename(
      existingName,
      path.extname(existingName),
    );
    const supersededBySlot = writtenSlots.has(existingSlot);
    const stillReferenced =
      referencedFilenames.has(existingName) ||
      referencedSlots.has(existingSlot);

    if (supersededBySlot || !stillReferenced) {
      await rm(existingPath);
      removedLegacyFiles.push(existingName);
    }
  }

  let existingManifestFiles = [];
  try {
    const parsedExisting = JSON.parse(await readFile(manifestOut, "utf8"));
    if (Array.isArray(parsedExisting?.files)) {
      existingManifestFiles = parsedExisting.files;
    }
  } catch {
    existingManifestFiles = [];
  }

  const survivingFiles = new Set(await readdir(outDir));
  const preservedEntries = existingManifestFiles.filter((entry) => {
    if (!entry || typeof entry !== "object") return false;
    if (typeof entry.slot !== "string" || typeof entry.name !== "string") {
      return false;
    }
    if (writtenSlots.has(entry.slot) || writtenTargets.has(entry.name)) {
      return false;
    }
    if (!survivingFiles.has(entry.name)) return false;
    return (
      referencedFilenames.has(entry.name) || referencedSlots.has(entry.slot)
    );
  });

  const manifestTemp = `${manifestOut}.tmp-${process.pid}`;
  await writeFile(
    manifestTemp,
    formatManifestJson(validated, preservedEntries),
    {
      encoding: "utf8",
      mode: 0o644,
    },
  );
  await rename(manifestTemp, manifestOut);

  console.log(
    `Synced ${verifiedPayloads.length} verified screenshot(s) for commit ${validated.commit_sha.slice(0, 7)} (${validated.captured_at}).`,
  );

  return {
    status: "updated",
    synced: true,
    commit_sha: validated.commit_sha,
    captured_at: validated.captured_at,
    files: validated.files.map((entry) => entry.targetName),
    removedLegacyFiles,
  };
}

export function parseCliArgs(argv) {
  const parsed = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--force") {
      parsed.force = true;
      continue;
    }
    const next = argv[index + 1];
    if (
      arg === "--manifest-dir" ||
      arg === "--out-dir" ||
      arg === "--manifest-out" ||
      arg === "--repo-root" ||
      arg === "--base-url"
    ) {
      if (!next || next.startsWith("--")) {
        throw new Error(`Flag ${arg} requires a value`);
      }
      if (arg === "--manifest-dir") parsed.manifestDir = next;
      if (arg === "--out-dir") parsed.outDir = next;
      if (arg === "--manifest-out") parsed.manifestOut = next;
      if (arg === "--repo-root") parsed.repoRoot = next;
      if (arg === "--base-url") parsed.baseUrl = next;
      index += 1;
      continue;
    }
    throw new Error(`Unknown argument: ${arg}`);
  }
  return parsed;
}

async function isExecutedAsCli() {
  if (!process.argv[1]) return false;
  try {
    const [selfReal, entryReal] = await Promise.all([
      realpath(fileURLToPath(import.meta.url)),
      realpath(path.resolve(process.argv[1])),
    ]);
    return selfReal === entryReal;
  } catch {
    return false;
  }
}

if (await isExecutedAsCli()) {
  try {
    const args = parseCliArgs(process.argv.slice(2));
    await syncScreenshots(args);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
