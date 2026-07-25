import fs from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parseArgs } from "./lib/runtime.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPOSITORY_ROOT = path.resolve(HERE, "..");
const WORKSPACE_MARKER = ".consulting-slide-workbench.json";

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      windowsHide: true,
      stdio: "inherit",
    });
    child.on("error", reject);
    child.on("exit", (code) => resolve(code ?? 1));
  });
}

function runId() {
  return new Date().toISOString().replace(/[:.]/gu, "-");
}

async function assertOwnedWorkspace(workspace) {
  const markerPath = path.join(workspace, WORKSPACE_MARKER);
  let marker;
  try {
    marker = JSON.parse(await fs.readFile(markerPath, "utf8"));
  } catch {
    throw new Error(`Run setup.mjs first. Workspace marker was not found: ${markerPath}`);
  }
  if (
    marker.schema !== "consulting-slide-workbench-local/v1"
    || marker.owner !== "consulting-slide-workbench"
  ) {
    throw new Error(`Workspace marker is invalid: ${markerPath}`);
  }
}

export async function runSmoke({
  workspacePath,
  enablePowerPoint = false,
} = {}) {
  if (!workspacePath) throw new Error("runSmoke requires workspacePath");
  const workspace = path.resolve(workspacePath);
  await assertOwnedWorkspace(workspace);
  const output = path.join(workspace, "outputs", `synthetic-architecture-${runId()}-${process.pid}`);
  const blueprint = path.join(REPOSITORY_ROOT, "examples", "synthetic-architecture.blueprint.json");
  const args = [
    path.join(HERE, "run-pipeline.mjs"),
    "--blueprint", blueprint,
    "--outdir", output,
    "--basename", "synthetic-architecture",
    "--repair",
  ];
  if (enablePowerPoint) args.push("--powerpoint");
  const code = await run(process.execPath, args);
  return {
    code,
    output,
    summary: path.join(output, "pipeline-summary.json"),
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.workspace) {
    throw new Error("Usage: smoke.mjs --workspace <setup-workspace> [--powerpoint]");
  }
  const result = await runSmoke({
    workspacePath: String(args.workspace),
    enablePowerPoint: Boolean(args.powerpoint),
  });
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  if (result.code !== 0) process.exitCode = result.code;
}

if (path.resolve(process.argv[1] || "") === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

