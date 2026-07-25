import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, writeJson } from "./lib/runtime.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const MANIFEST_PATH = path.join(ROOT, "public-package-manifest.json");
const EXCLUDED_DIRECTORIES = new Set([
  ".git",
  "local-workspace",
  "node_modules",
  "outputs",
]);
const EXCLUDED_FILES = new Set([
  ".consulting-slide-pro-owner.json",
  "public-package-manifest.json",
]);

async function collectFiles(directory) {
  const files = [];
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) continue;
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (!EXCLUDED_DIRECTORIES.has(entry.name)) files.push(...await collectFiles(absolute));
    } else if (entry.isFile() && !EXCLUDED_FILES.has(entry.name)) {
      files.push(absolute);
    }
  }
  return files;
}

async function hashFile(filePath) {
  return crypto.createHash("sha256").update(await fs.readFile(filePath)).digest("hex");
}

export async function createPublicPackageManifest() {
  const current = JSON.parse(await fs.readFile(MANIFEST_PATH, "utf8"));
  const files = (await collectFiles(ROOT))
    .sort((left, right) => left.localeCompare(right, "en"));
  const entries = [];
  for (const filePath of files) {
    entries.push({
      path: path.relative(ROOT, filePath).replaceAll("\\", "/"),
      sha256: await hashFile(filePath),
      bytes: (await fs.stat(filePath)).size,
    });
  }
  return {
    schemaVersion: current.schemaVersion,
    name: current.name,
    version: current.version,
    files: entries,
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const expected = await createPublicPackageManifest();
  if (args.write) {
    await writeJson(MANIFEST_PATH, expected);
    process.stdout.write(`${JSON.stringify({ updated: true, files: expected.files.length }, null, 2)}\n`);
    return;
  }
  const actual = JSON.parse(await fs.readFile(MANIFEST_PATH, "utf8"));
  const passed = JSON.stringify(actual) === JSON.stringify(expected);
  process.stdout.write(`${JSON.stringify({ passed, files: expected.files.length }, null, 2)}\n`);
  if (!passed) process.exitCode = 2;
}

if (path.resolve(process.argv[1] || "") === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
