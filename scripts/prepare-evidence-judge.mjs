import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createEvidenceJudgePacket } from "./lib/evidence-judge.mjs";
import { parseArgs, readJson, writeJson } from "./lib/runtime.mjs";

export async function prepareEvidenceJudge({ candidateSetPath, outDir }) {
  const candidateSet = await readJson(candidateSetPath);
  const { packet, mapping } = await createEvidenceJudgePacket(candidateSet, { baseDir: process.cwd() });
  await fs.mkdir(outDir, { recursive: true });
  const packetPath = path.join(outDir, "evidence-judge-packet.json");
  const mappingPath = path.join(outDir, "evidence-judge-map.json");
  const promptPath = path.join(outDir, "evidence-judge-prompt.md");
  await writeJson(packetPath, packet);
  await writeJson(mappingPath, mapping);
  const prompt = [
    "# Independent Evidence Judge",
    "",
    "You are independent from the slide author and layout selector.",
    "Evaluate only source support. Ignore visual quality and candidate order.",
    "Read `evidence-judge-packet.json` and return JSON that follows `consulting-slide-evidence-verdict/v1`.",
    "",
    "For every critical and major claim, return:",
    "- `claimId`",
    "- `status`: supported, partially-supported, unsupported, or not-verifiable",
    "- the unchanged `severity`",
    "- a short source quote when supported",
    "- a concise rationale",
    "",
    "Return three 0–100 scores per candidate: sourceFidelity, inferenceDiscipline, caveatIntegrity.",
    "Set `eligible` to false when a critical claim is unsupported or not-verifiable.",
    "Copy `packetDigest` exactly. Return JSON only.",
    "",
  ].join("\n");
  await fs.writeFile(promptPath, prompt, "utf8");
  return { packetPath, mappingPath, promptPath, packetDigest: packet.packetDigest };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.candidates || !args.outdir) {
    throw new Error("Usage: prepare-evidence-judge.mjs --candidates <candidate-set.json> --outdir <directory>");
  }
  const result = await prepareEvidenceJudge({
    candidateSetPath: path.resolve(String(args.candidates)),
    outDir: path.resolve(String(args.outdir)),
  });
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
}

if (path.resolve(process.argv[1] || "") === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
