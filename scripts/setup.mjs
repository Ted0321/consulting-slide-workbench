import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, writeJson } from "./lib/runtime.mjs";

const WORKSPACE_SCHEMA = "consulting-slide-workbench-local/v1";
const WORKSPACE_OWNER = "consulting-slide-workbench";
const WORKSPACE_MARKER = ".consulting-slide-workbench.json";

function assertSafeWorkspacePath(workspacePath) {
  const resolved = path.resolve(workspacePath);
  if (path.parse(resolved).root === resolved) {
    const error = new Error(`Refusing to use a filesystem root as a workspace: ${resolved}`);
    error.code = "UNSAFE_WORKSPACE_PATH";
    throw error;
  }
  return resolved;
}

async function readMarker(workspace) {
  const markerPath = path.join(workspace, WORKSPACE_MARKER);
  const marker = JSON.parse(await fs.readFile(markerPath, "utf8"));
  if (marker.schema !== WORKSPACE_SCHEMA || marker.owner !== WORKSPACE_OWNER) {
    const error = new Error(`Workspace marker is invalid: ${markerPath}`);
    error.code = "WORKSPACE_OWNER_MISMATCH";
    throw error;
  }
  return marker;
}

export async function setupWorkspace(workspacePath, {
  repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."),
} = {}) {
  const workspace = assertSafeWorkspacePath(workspacePath);
  let entries = [];
  try {
    const stats = await fs.lstat(workspace);
    if (stats.isSymbolicLink() || !stats.isDirectory()) {
      const error = new Error(`Workspace must be a real directory: ${workspace}`);
      error.code = "UNSAFE_WORKSPACE_PATH";
      throw error;
    }
    entries = await fs.readdir(workspace);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    await fs.mkdir(workspace, { recursive: true });
  }

  if (entries.length > 0 && !entries.includes(WORKSPACE_MARKER)) {
    const error = new Error(
      `Refusing to adopt a non-empty directory without ${WORKSPACE_MARKER}: ${workspace}`,
    );
    error.code = "WORKSPACE_NOT_OWNED";
    throw error;
  }

  let marker;
  if (entries.includes(WORKSPACE_MARKER)) marker = await readMarker(workspace);
  else {
    marker = {
      schema: WORKSPACE_SCHEMA,
      owner: WORKSPACE_OWNER,
      createdAt: new Date().toISOString(),
    };
    await writeJson(path.join(workspace, WORKSPACE_MARKER), marker);
  }

  const outputs = path.join(workspace, "outputs");
  await fs.mkdir(outputs, { recursive: true });
  const configPath = path.join(workspace, "workbench.config.json");
  try {
    await fs.access(configPath);
  } catch {
    await writeJson(configPath, {
      schema: "consulting-slide-workbench-config/v1",
      repositoryRoot: path.resolve(repositoryRoot),
      outputRoot: outputs,
      defaultBlueprint: "examples/synthetic-architecture.blueprint.json",
      defaultFont: "Noto Sans JP",
    });
  }

  return {
    workspace,
    marker: path.join(workspace, WORKSPACE_MARKER),
    config: configPath,
    outputs,
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.workspace) {
    throw new Error("Usage: setup.mjs --workspace <dedicated-directory> [--json]");
  }
  const result = await setupWorkspace(String(args.workspace));
  if (args.json) process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  else {
    process.stdout.write([
      `Workspace: ${result.workspace}`,
      `Configuration: ${result.config}`,
      `Outputs: ${result.outputs}`,
    ].join("\n") + "\n");
  }
}

if (path.resolve(process.argv[1] || "") === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

