import path from "node:path";
import { fileURLToPath } from "node:url";
import { runPreflight } from "./preflight.mjs";
import { parseArgs, writeJson } from "./lib/runtime.mjs";

export function recommendTrack(report) {
  if (report.checks.node.passed && report.checks.artifactTool.passed) return "reference";
  if (report.checks.node.passed) return "porting";
  return "blocked";
}

export async function runDoctor({
  outDir = null,
  probePowerPoint = false,
} = {}) {
  const report = await runPreflight({
    outDir,
    probePowerPoint,
  });
  return {
    ...report,
    recommendedTrack: recommendTrack(report),
  };
}

function humanSummary(report) {
  const powerPoint = report.checks.powerPoint;
  return [
    `Operating system: ${process.platform} ${process.arch}`,
    `Node.js: ${report.checks.node.passed ? `available (${report.checks.node.version})` : "unavailable"}`,
    `Noto Sans JP: ${report.checks.font.passed ? "available" : "not found"}`,
    `Artifact Tool: ${report.checks.artifactTool.passed ? `available (${report.checks.artifactTool.path})` : "unavailable"}`,
    `PowerPoint desktop: ${powerPoint.status}`,
    `Output directory: ${report.checks.output.state}`,
    `Recommended track: ${report.recommendedTrack}`,
  ].join("\n");
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const report = await runDoctor({
    outDir: args.outdir ? path.resolve(String(args.outdir)) : null,
    probePowerPoint: Boolean(args["probe-powerpoint"]),
  });
  if (args.out) await writeJson(path.resolve(String(args.out)), report);
  if (args.json) process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  else process.stdout.write(`${humanSummary(report)}\n`);

  const hardFailure = !report.checks.node.passed || !report.checks.output.passed;
  const referenceRequired = Boolean(args["require-reference"]) && !report.checks.artifactTool.passed;
  if (hardFailure || referenceRequired) process.exitCode = 2;
}

if (path.resolve(process.argv[1] || "") === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

