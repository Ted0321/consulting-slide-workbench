import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateEvidenceLedger } from "./lib/evidence-ledger.mjs";
import { parseArgs, readJson, writeJson } from "./lib/runtime.mjs";

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.ledger) {
    throw new Error("Usage: validate-evidence-ledger.mjs --ledger <evidence-ledger.json> [--out <report.json>] [--strict]");
  }
  const ledger = await readJson(path.resolve(String(args.ledger)));
  const report = validateEvidenceLedger(ledger);
  if (args.out) await writeJson(path.resolve(String(args.out)), report);
  process.stdout.write(`${JSON.stringify(report.summary, null, 2)}\n`);
  if (report.summary.errors > 0 || (args.strict && report.summary.warnings > 0)) process.exitCode = 2;
}

if (path.resolve(process.argv[1] || "") === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

export default validateEvidenceLedger;
