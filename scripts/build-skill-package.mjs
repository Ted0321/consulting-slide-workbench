import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parseArgs, writeJson } from "./lib/runtime.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const MAP_PATH = path.join(ROOT, "skill-package-map.json");

function normalize(relativePath) {
  return relativePath.replaceAll("\\", "/");
}

function assertVersion(value) {
  if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/u.test(value)) {
    throw new Error(`Invalid Skill version: ${value}`);
  }
  return value;
}

async function assertNewOutputDirectory(target) {
  const resolved = path.resolve(target);
  const parsedRoot = path.parse(resolved).root;
  if (resolved === parsedRoot || resolved === ROOT) {
    throw new Error(`Unsafe Skill output path: ${resolved}`);
  }
  try {
    await fs.lstat(resolved);
    throw new Error(`Skill output directory already exists: ${resolved}`);
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
  return resolved;
}

function isExcluded(relativePath, entry) {
  const normalized = normalize(relativePath);
  const basename = path.posix.basename(normalized);
  return (
    (entry.excludeBasenames || []).includes(basename)
    || (entry.excludePrefixes || []).some((prefix) => normalized.startsWith(prefix))
    || (entry.excludeSuffixes || []).some((suffix) => normalized.endsWith(suffix))
  );
}

async function walk(directory) {
  const files = [];
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) {
      throw new Error(`Symbolic links are not allowed in a Skill package: ${absolute}`);
    }
    if (entry.isDirectory()) files.push(...await walk(absolute));
    else if (entry.isFile()) files.push(absolute);
    else throw new Error(`Unsupported Skill package entry: ${absolute}`);
  }
  return files.sort((left, right) => left.localeCompare(right, "en"));
}

async function copyRegularFile(source, target) {
  const stats = await fs.lstat(source);
  if (!stats.isFile() || stats.isSymbolicLink()) {
    throw new Error(`Skill source must be a regular file: ${source}`);
  }
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.copyFile(source, target, fs.constants.COPYFILE_EXCL);
}

async function hashFile(filePath) {
  const content = await fs.readFile(filePath);
  return crypto.createHash("sha256").update(content).digest("hex");
}

async function snapshot(directory, excluded = new Set()) {
  const entries = [];
  for (const filePath of await walk(directory)) {
    const relative = normalize(path.relative(directory, filePath));
    if (excluded.has(relative)) continue;
    entries.push({
      path: relative,
      sha256: await hashFile(filePath),
      bytes: (await fs.stat(filePath)).size
    });
  }
  return entries;
}

function sourceCommit() {
  try {
    return execFileSync("git", ["-C", ROOT, "rev-parse", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"]
    }).trim();
  } catch {
    return "unknown";
  }
}

async function copyMappedEntry(entry, packageRoot, targets) {
  const source = path.resolve(ROOT, entry.source);
  const target = path.resolve(packageRoot, entry.target);
  const relativeTarget = path.relative(packageRoot, target);
  if (relativeTarget.startsWith("..") || path.isAbsolute(relativeTarget)) {
    throw new Error(`Skill mapping escapes package root: ${entry.target}`);
  }

  if (entry.type === "file") {
    if (targets.has(normalize(entry.target))) {
      throw new Error(`Duplicate Skill target: ${entry.target}`);
    }
    targets.add(normalize(entry.target));
    await copyRegularFile(source, target);
    return 1;
  }

  if (entry.type !== "directory") {
    throw new Error(`Unsupported Skill mapping type: ${entry.type}`);
  }

  let count = 0;
  for (const filePath of await walk(source)) {
    const relative = normalize(path.relative(source, filePath));
    if (isExcluded(relative, entry)) continue;
    const mapped = normalize(path.join(entry.target, relative));
    if (targets.has(mapped)) throw new Error(`Duplicate Skill target: ${mapped}`);
    targets.add(mapped);
    await copyRegularFile(filePath, path.join(packageRoot, mapped));
    count += 1;
  }
  return count;
}

export async function buildSkillPackage({ version, outdir }) {
  const map = JSON.parse(await fs.readFile(MAP_PATH, "utf8"));
  const resolvedVersion = assertVersion(String(version || map.package.defaultVersion));
  const releaseRoot = await assertNewOutputDirectory(
    outdir || path.join(ROOT, "dist", `consulting-slide-pro-v${resolvedVersion}`)
  );
  const packageRoot = path.join(releaseRoot, map.package.name);
  await fs.mkdir(packageRoot, { recursive: true });

  const targets = new Set();
  let copiedFiles = 0;
  for (const entry of map.entries) {
    copiedFiles += await copyMappedEntry(entry, packageRoot, targets);
  }

  const commit = sourceCommit();
  const packageManifest = {
    schemaVersion: "consulting-slide-pro-skill-package/v1",
    name: map.package.name,
    version: resolvedVersion,
    status: "public-beta",
    source: {
      repository: "https://github.com/Ted0321/consulting-slide-workbench",
      commit
    },
    quality: {
      defaultLevel: "B",
      powerpointLevel: "C",
      normalSlideRange: "1-5"
    },
    publicInterface: "references/public-interface-v1.json",
    promptEntry: "references/prompt-a-v3.3.md",
    blueprintSchema: "references/slide-blueprint-v2.schema.json",
    candidateSetSchema: "references/slide-candidate-set-v1.schema.json",
    preflight: "scripts/preflight.mjs",
    adaptivePipeline: "scripts/run-adaptive-pipeline.mjs",
    syntheticSamples: [
      "examples/synthetic-waterfall.blueprint.json",
      "examples/synthetic-roadmap.blueprint.json",
      "examples/synthetic-dashboard.blueprint.json",
      "examples/synthetic-architecture.blueprint.json",
      "examples/synthetic-process.blueprint.json",
      "examples/synthetic-comparison.blueprint.json"
    ],
    privateBenchmarkIncluded: false,
    starterGoldenIncluded: false
  };
  await writeJson(path.join(packageRoot, "package-manifest.json"), packageManifest);

  const releaseLock = {
    schemaVersion: "consulting-slide-pro-skill-release-lock/v1",
    name: map.package.name,
    version: resolvedVersion,
    sourceCommit: commit,
    files: await snapshot(packageRoot, new Set(["release-lock.json"]))
  };
  await writeJson(path.join(packageRoot, "release-lock.json"), releaseLock);

  const releaseManifest = {
    schemaVersion: "consulting-slide-pro-skill-release/v1",
    name: map.package.name,
    version: resolvedVersion,
    status: "public-beta",
    sourceCommit: commit,
    packagePath: map.package.name,
    privateBenchmarkIncluded: false,
    starterGoldenIncluded: false,
    files: await snapshot(packageRoot)
  };
  await writeJson(path.join(releaseRoot, "release-manifest.json"), releaseManifest);

  return {
    passed: true,
    version: resolvedVersion,
    releaseRoot,
    packageRoot,
    copiedFiles,
    packageFiles: releaseManifest.files.length,
    sourceCommit: commit
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const result = await buildSkillPackage({
    version: args.version,
    outdir: args.outdir
  });
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
}

if (path.resolve(process.argv[1] || "") === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
