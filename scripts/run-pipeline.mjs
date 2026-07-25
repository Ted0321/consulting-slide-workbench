import fs from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { buildDeck } from "./build-pptx.mjs";
import { createProofPack } from "./score-artifact.mjs";
import {
  ensureOwnedDirectory,
  parseArgs,
  removeOwnedDirectory,
} from "./lib/runtime.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const QA_ROOT = path.resolve(HERE, "qa");

function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: "inherit", windowsHide: true, ...options });
    child.on("error", reject);
    child.on("exit", (code) => resolve(code ?? 1));
  });
}

async function runQa(pptxPath, outDir) {
  const qaDir = path.join(outDir, "qa");
  await ensureOwnedDirectory(qaDir, { purpose: "geometry-qa" });
  const code = await run(process.execPath, [
    path.join(QA_ROOT, "run.mjs"),
    "--pptx", pptxPath,
    "--workspace", qaDir,
    "--rules", path.join(QA_ROOT, "rules.json"),
    "--out", path.join(qaDir, "consulting-slide-qa.json"),
    "--fail-on", "error",
  ]);
  return code;
}

async function repair(pptxPath, outDir, basename) {
  const repairDir = path.join(outDir, "repair");
  const repairedPath = path.join(outDir, `${basename}.repaired.pptx`);
  const code = await run(process.execPath, [
    path.join(QA_ROOT, "repair.mjs"),
    "--pptx", pptxPath,
    "--output", repairedPath,
    "--workspace", repairDir,
    "--rules", path.join(QA_ROOT, "rules.json"),
  ]);
  if (code !== 0) throw new Error(`Automatic repair failed with exit code ${code}`);
  const originalPath = path.join(outDir, `${basename}.pre-repair.pptx`);
  await fs.copyFile(pptxPath, originalPath);
  await fs.copyFile(repairedPath, pptxPath);
  return { repairedPath, originalPath };
}

async function powerPointRoundTrip(pptxPath, outDir) {
  if (process.platform !== "win32") return { status: "not-performed", reason: "non-windows-runtime" };
  const renderDir = path.join(outDir, "powerpoint-render");
  const code = await run("powershell.exe", [
    "-NoProfile",
    "-ExecutionPolicy", "Bypass",
    "-File", path.join(HERE, "powerpoint-render.ps1"),
    "-Path", pptxPath,
    "-OutDir", renderDir,
  ]);
  if (code === 0) return { status: "passed", reason: null };
  if (code === 3) return { status: "not-performed", reason: "desktop-session-unavailable" };
  return { status: "failed", reason: `renderer-exit-${code}` };
}

export async function runPipeline({
  blueprintPath,
  outDir,
  basename = "consulting-slide",
  enableRepair = false,
  enablePowerPoint = false,
}) {
  const manifest = await buildDeck({ blueprintPath: path.resolve(blueprintPath), outDir: path.resolve(outDir), basename });
  let qaCode = await runQa(manifest.output, outDir);
  let repairStatus = "not-needed";
  if (qaCode !== 0 && enableRepair) {
    await repair(manifest.output, outDir, basename);
    repairStatus = "performed";
    await removeOwnedDirectory(path.join(outDir, "qa"), { purpose: "geometry-qa" });
    qaCode = await runQa(manifest.output, outDir);
  }
  const powerPointResult = enablePowerPoint
    ? await powerPointRoundTrip(manifest.output, outDir)
    : { status: "not-performed", reason: "not-requested" };
  const proof = await createProofPack({
    outDir,
    basename,
    powerPointStatus: powerPointResult.status,
    blueprintPath: path.resolve(blueprintPath),
  });
  const summary = {
    output: manifest.output,
    slides: manifest.slides.length,
    qa: qaCode === 0 ? "passed" : "failed",
    repair: repairStatus,
    powerPointRoundTrip: powerPointResult.status,
    powerPointRoundTripReason: powerPointResult.reason,
    quality: proof.quality,
    layoutDiversity: {
      passed: manifest.layoutDiversity.passed,
      warnings: manifest.layoutDiversity.warnings,
    },
  };
  await fs.writeFile(path.join(outDir, "pipeline-summary.json"), `${JSON.stringify(summary, null, 2)}\n`, "utf8");
  return summary;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.blueprint || !args.outdir) throw new Error("Usage: run-pipeline.mjs --blueprint <blueprint.json> --outdir <directory> [--basename name] [--repair] [--powerpoint]");
  const summary = await runPipeline({
    blueprintPath: path.resolve(String(args.blueprint)),
    outDir: path.resolve(String(args.outdir)),
    basename: String(args.basename || "consulting-slide"),
    enableRepair: Boolean(args.repair),
    enablePowerPoint: Boolean(args.powerpoint),
  });
  process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
  if (summary.qa !== "passed" || summary.powerPointRoundTrip === "failed") process.exitCode = 2;
}

if (path.resolve(process.argv[1] || "") === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
