import fs from "node:fs/promises";
import path from "node:path";

const packetPath = path.resolve(process.argv[2]);
const outputPath = path.resolve(process.argv[3]);
const rejectedBlindIds = new Set(String(process.argv[4] || "").split(",").filter(Boolean));
if (!process.argv[2] || !process.argv[3]) {
  throw new Error("Usage: create-evidence-verdict-fixture.mjs <packet.json> <output.json>");
}

const packet = JSON.parse(await fs.readFile(packetPath, "utf8"));
const verdicts = {
  schemaVersion: "consulting-slide-evidence-verdict/v1",
  packetDigest: packet.packetDigest,
  judge: {
    provider: "TEST_FIXTURE_ONLY",
    model: "NOT_AN_INDEPENDENT_JUDGE",
    independentContext: true,
  },
  cases: packet.cases.map((testCase) => ({
    caseId: testCase.caseId,
    candidates: testCase.candidates.map((candidate) => {
      const rejected = rejectedBlindIds.has(candidate.blindId);
      let rejectedCritical = false;
      return {
        blindId: candidate.blindId,
        eligible: !rejected,
        scores: {
          sourceFidelity: rejected ? 40 : 92,
          inferenceDiscipline: rejected ? 40 : 92,
          caveatIntegrity: rejected ? 40 : 92,
        },
        claims: candidate.claims
          .filter((claim) => claim.severity !== "minor")
          .map((claim) => {
            const rejectThisClaim = rejected && claim.severity === "critical" && !rejectedCritical;
            if (rejectThisClaim) rejectedCritical = true;
            return {
              claimId: claim.claimId,
              status: rejectThisClaim ? "unsupported" : "supported",
              severity: claim.severity,
              sourceQuote: rejectThisClaim ? "" : testCase.source.text.replace(/\s+/gu, " ").slice(0, 80),
              rationale: rejectThisClaim
                ? "Synthetic unsupported critical claim for fallback testing."
                : "Synthetic fixture for pipeline integration testing only.",
            };
          }),
        blockers: rejected ? ["Synthetic critical-claim failure for fallback testing."] : [],
      };
    }),
  })),
};

await fs.mkdir(path.dirname(outputPath), { recursive: true });
await fs.writeFile(outputPath, `${JSON.stringify(verdicts, null, 2)}\n`, "utf8");
process.stdout.write(`${outputPath}\n`);
