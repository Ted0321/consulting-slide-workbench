import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateEvidenceVerdicts } from "./lib/evidence-judge.mjs";
import { parseArgs, readJson, writeJson } from "./lib/runtime.mjs";

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.packet || !args.verdicts) {
    throw new Error("Usage: validate-evidence-verdict.mjs --packet <packet.json> --verdicts <verdicts.json> [--out report.json]");
  }
  const [packet, verdicts] = await Promise.all([
    readJson(path.resolve(String(args.packet))),
    readJson(path.resolve(String(args.verdicts))),
  ]);
  const report = validateEvidenceVerdicts(packet, verdicts);
  if (args.out) await writeJson(path.resolve(String(args.out)), report);
  process.stdout.write(`${JSON.stringify(report.summary, null, 2)}\n`);
  if (!report.summary.passed) process.exitCode = 2;
}

if (path.resolve(process.argv[1] || "") === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
