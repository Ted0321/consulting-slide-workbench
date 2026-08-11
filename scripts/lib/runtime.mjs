import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const OUTPUT_OWNER = "consulting-slide-pro";
const OUTPUT_OWNERSHIP_SCHEMA = "consulting-slide-pro-output-ownership/v1";
const OUTPUT_OWNERSHIP_MARKER = ".consulting-slide-pro-owner.json";

export function parseArgs(argv) {
  const values = {};
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const next = argv[index + 1];
    if (!next || next.startsWith("--")) values[key] = true;
    else {
      values[key] = next;
      index += 1;
    }
  }
  return values;
}

function configuredModulePath(value) {
  if (!value) return null;
  if (String(value).startsWith("file://")) return fileURLToPath(String(value));
  return path.resolve(String(value));
}

export function artifactToolCandidates({
  env = process.env,
  execPath = process.execPath,
} = {}) {
  const executableDir = path.dirname(path.resolve(execPath));
  const moduleRelativePath = path.join("@oai", "artifact-tool", "dist", "artifact_tool.mjs");
  return [
    configuredModulePath(env.CODEX_ARTIFACT_TOOL),
    configuredModulePath(env.ARTIFACT_TOOL_MODULE),
    env.CODEX_NODE_MODULES ? path.join(path.resolve(env.CODEX_NODE_MODULES), moduleRelativePath) : null,
    path.join(executableDir, "node_modules", moduleRelativePath),
    path.resolve(executableDir, "..", "node_modules", moduleRelativePath),
    env.DISABLE_PORTABLE_ARTIFACT_TOOL === "1"
      ? null
      : fileURLToPath(new URL("./portable-artifact-tool.mjs", import.meta.url)),
  ].filter((candidate, index, values) => candidate && values.indexOf(candidate) === index);
}

export async function resolveArtifactTool(options = {}) {
  const candidates = artifactToolCandidates(options);
  const attempts = [];
  for (const candidate of candidates) {
    try {
      if (!(await fs.stat(candidate)).isFile()) {
        attempts.push({ candidate, reason: "not-a-file" });
        continue;
      }
      return {
        path: candidate,
        module: await import(pathToFileURL(candidate).href),
        candidates,
      };
    } catch (error) {
      attempts.push({
        candidate,
        reason: error?.code === "ENOENT" ? "not-found" : String(error?.message || error),
      });
    }
  }
  const error = new Error([
    "@oai/artifact-tool could not be loaded from any supported runtime location.",
    "Set CODEX_ARTIFACT_TOOL to artifact_tool.mjs, ARTIFACT_TOOL_MODULE to a file URL/path,",
    "or CODEX_NODE_MODULES to the Node.js modules directory bundled with Codex.",
    `Searched: ${candidates.join(", ") || "(no candidate paths)"}`,
  ].join(" "));
  error.code = "ARTIFACT_TOOL_UNAVAILABLE";
  error.candidates = candidates;
  error.attempts = attempts;
  throw error;
}

export async function loadArtifactTool(options = {}) {
  return (await resolveArtifactTool(options)).module;
}

export async function readJson(filePath) {
  return JSON.parse(await fs.readFile(path.resolve(filePath), "utf8"));
}

export async function writeJson(filePath, value) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

export async function writeBlob(filePath, blob) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, Buffer.from(await blob.arrayBuffer()));
}

export async function pathExists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

function outputOwnershipError(message, code) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function assertSafeOwnedDirectoryPath(directoryPath) {
  const resolved = path.resolve(directoryPath);
  if (path.parse(resolved).root === resolved) {
    throw outputOwnershipError(`Refusing to manage a filesystem root as pipeline output: ${resolved}`, "UNSAFE_OUTPUT_PATH");
  }
  return resolved;
}

async function readOwnershipMarker(directoryPath, purpose) {
  const markerPath = path.join(directoryPath, OUTPUT_OWNERSHIP_MARKER);
  let marker;
  try {
    marker = JSON.parse(await fs.readFile(markerPath, "utf8"));
  } catch (error) {
    if (error?.code === "ENOENT") {
      throw outputOwnershipError(
        `Refusing to modify or delete an unowned output directory: ${directoryPath}. Use a new empty directory.`,
        "OUTPUT_NOT_OWNED",
      );
    }
    throw outputOwnershipError(`Invalid output ownership marker: ${markerPath}`, "INVALID_OUTPUT_MARKER");
  }
  if (
    marker?.schema !== OUTPUT_OWNERSHIP_SCHEMA
    || marker?.owner !== OUTPUT_OWNER
    || marker?.purpose !== purpose
  ) {
    throw outputOwnershipError(`Output ownership marker does not match purpose "${purpose}": ${markerPath}`, "OUTPUT_OWNER_MISMATCH");
  }
  return marker;
}

async function nearestExistingDirectory(directoryPath) {
  let candidate = path.resolve(directoryPath);
  while (true) {
    try {
      const stats = await fs.lstat(candidate);
      return { path: candidate, stats };
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
      const parent = path.dirname(candidate);
      if (parent === candidate) throw error;
      candidate = parent;
    }
  }
}

export async function inspectOutputDirectory(directoryPath, { purpose = null } = {}) {
  let resolved;
  try {
    resolved = assertSafeOwnedDirectoryPath(directoryPath);
    const stats = await fs.lstat(resolved);
    if (stats.isSymbolicLink() || !stats.isDirectory()) {
      return {
        ready: false,
        path: resolved,
        state: "unsafe-type",
        code: "UNSAFE_OUTPUT_PATH",
        reason: "Output must be a real directory, not a file or symbolic link.",
      };
    }
    await fs.access(resolved, fs.constants.W_OK);
    const entries = await fs.readdir(resolved);
    if (entries.length === 0) {
      return { ready: true, path: resolved, state: "empty", code: null, reason: null };
    }
    if (purpose && entries.includes(OUTPUT_OWNERSHIP_MARKER)) {
      try {
        await readOwnershipMarker(resolved, purpose);
        return { ready: true, path: resolved, state: "owned", code: null, reason: null };
      } catch (error) {
        return {
          ready: false,
          path: resolved,
          state: "ownership-mismatch",
          code: error.code || "OUTPUT_OWNER_MISMATCH",
          reason: error.message,
        };
      }
    }
    return {
      ready: false,
      path: resolved,
      state: "non-empty",
      code: "OUTPUT_NOT_EMPTY",
      reason: "Use a new empty output directory to avoid overwriting existing artifacts.",
    };
  } catch (error) {
    if (error?.code !== "ENOENT") {
      return {
        ready: false,
        path: resolved || path.resolve(directoryPath),
        state: "unavailable",
        code: error.code || "OUTPUT_UNAVAILABLE",
        reason: error.message,
      };
    }
    try {
      const parent = await nearestExistingDirectory(path.dirname(resolved));
      if (parent.stats.isSymbolicLink() || !parent.stats.isDirectory()) {
        return {
          ready: false,
          path: resolved,
          state: "unsafe-parent",
          code: "UNSAFE_OUTPUT_PATH",
          reason: `Nearest existing parent is not a real directory: ${parent.path}`,
        };
      }
      await fs.access(parent.path, fs.constants.W_OK);
      return {
        ready: true,
        path: resolved,
        state: "new",
        code: null,
        reason: null,
        writableParent: parent.path,
      };
    } catch (parentError) {
      return {
        ready: false,
        path: resolved,
        state: "parent-unavailable",
        code: parentError.code || "OUTPUT_PARENT_UNAVAILABLE",
        reason: parentError.message,
      };
    }
  }
}

export async function ensureOwnedDirectory(directoryPath, { purpose }) {
  if (!purpose) throw new Error("ensureOwnedDirectory requires a purpose");
  const resolved = assertSafeOwnedDirectoryPath(directoryPath);
  let exists = true;
  try {
    const stats = await fs.lstat(resolved);
    if (stats.isSymbolicLink() || !stats.isDirectory()) {
      throw outputOwnershipError(`Output path must be a real directory, not a file or symbolic link: ${resolved}`, "UNSAFE_OUTPUT_PATH");
    }
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
    exists = false;
  }
  if (!exists) await fs.mkdir(resolved, { recursive: true });
  const entries = await fs.readdir(resolved);
  if (entries.includes(OUTPUT_OWNERSHIP_MARKER)) {
    await readOwnershipMarker(resolved, purpose);
    return resolved;
  }
  if (entries.length > 0) {
    throw outputOwnershipError(
      `Refusing to adopt non-empty output directory without ${OUTPUT_OWNERSHIP_MARKER}: ${resolved}. Use a new empty directory.`,
      "OUTPUT_NOT_OWNED",
    );
  }
  await fs.writeFile(path.join(resolved, OUTPUT_OWNERSHIP_MARKER), `${JSON.stringify({
    schema: OUTPUT_OWNERSHIP_SCHEMA,
    owner: OUTPUT_OWNER,
    purpose,
    createdAt: new Date().toISOString(),
  }, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
  return resolved;
}

export async function removeOwnedDirectory(directoryPath, { purpose }) {
  if (!purpose) throw new Error("removeOwnedDirectory requires a purpose");
  const resolved = assertSafeOwnedDirectoryPath(directoryPath);
  const stats = await fs.lstat(resolved);
  if (stats.isSymbolicLink() || !stats.isDirectory()) {
    throw outputOwnershipError(`Refusing to delete a file or symbolic-link output path: ${resolved}`, "UNSAFE_OUTPUT_PATH");
  }
  await readOwnershipMarker(resolved, purpose);
  await fs.rm(resolved, { recursive: true });
}
