import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, writeJson } from "./lib/runtime.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILL_ROOT = path.resolve(HERE, "..");
const LOCK_PATH = path.join(SKILL_ROOT, "release-lock.json");
const EXCLUDED = new Set(["release-lock.json"]);

async function walk(directory) {
  const files = [];
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walk(absolute));
    else files.push(absolute);
  }
  return files;
}

async function fileHash(filePath) {
  return crypto.createHash("sha256").update(await fs.readFile(filePath)).digest("hex");
}

async function snapshot() {
  const files = (await walk(SKILL_ROOT))
    .filter((filePath) => !EXCLUDED.has(path.relative(SKILL_ROOT, filePath).replaceAll("\\", "/")))
    .sort();
  const entries = [];
  for (const filePath of files) {
    entries.push({
      path: path.relative(SKILL_ROOT, filePath).replaceAll("\\", "/"),
      sha256: await fileHash(filePath),
      bytes: (await fs.stat(filePath)).size,
    });
  }
  return entries;
}

async function createLock() {
  const manifest = JSON.parse(await fs.readFile(path.join(SKILL_ROOT, "package-manifest.json"), "utf8"));
  const lock = {
    schemaVersion: "consulting-slide-pro-release-lock/v1",
    version: manifest.release.version,
    createdAt: new Date().toISOString(),
    files: await snapshot(),
  };
  await writeJson(LOCK_PATH, lock);
  return { passed: true, mode: "create", version: lock.version, files: lock.files.length, lock: LOCK_PATH };
}

async function verifyLock() {
  const lock = JSON.parse(await fs.readFile(LOCK_PATH, "utf8"));
  const actual = await snapshot();
  const expectedByPath = new Map(lock.files.map((entry) => [entry.path, entry]));
  const actualByPath = new Map(actual.map((entry) => [entry.path, entry]));
  const missing = lock.files.filter((entry) => !actualByPath.has(entry.path)).map((entry) => entry.path);
  const added = actual.filter((entry) => !expectedByPath.has(entry.path)).map((entry) => entry.path);
  const changed = actual
    .filter((entry) => expectedByPath.has(entry.path) && expectedByPath.get(entry.path).sha256 !== entry.sha256)
    .map((entry) => entry.path);
  return {
    passed: missing.length === 0 && added.length === 0 && changed.length === 0,
    mode: "verify",
    version: lock.version,
    files: actual.length,
    missing,
    added,
    changed,
    lock: LOCK_PATH,
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const result = args.create ? await createLock() : await verifyLock();
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  if (!result.passed) process.exitCode = 2;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
