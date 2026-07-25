import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  evaluateCandidateManifest,
  evaluateGoldenRegression,
} from "./evaluate-golden-regression.mjs";

function layout(names, text = "本文") {
  return {
    elements: names.map((name, index) => ({
      name,
      text,
      bbox: [40 + index * 10, 300, 100, 40],
    })),
  };
}

test("resolves candidateLayout relative to the supplied layouts directory", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "starter-golden-"));
  const registryDir = path.join(root, "registry");
  const candidateDir = path.join(root, "candidate");
  await fs.mkdir(path.join(registryDir, "architecture"), { recursive: true });
  await fs.mkdir(path.join(candidateDir, "architecture"), { recursive: true });

  const golden = layout(["compound-core", "compound-input-1"], "十分な本文");
  const candidate = layout(["compound-core", "compound-input-1"], "十分な本文");
  await fs.writeFile(
    path.join(registryDir, "architecture", "slide-01.layout.json"),
    JSON.stringify(golden),
    "utf8",
  );
  await fs.writeFile(
    path.join(candidateDir, "architecture", "slide-01.layout.json"),
    JSON.stringify(candidate),
    "utf8",
  );
  await fs.writeFile(
    path.join(registryDir, "registry.json"),
    JSON.stringify({
      retentionThresholds: { textCharacters: 0.8, nativeElements: 0.8 },
      entries: [{
        id: "STARTER-01",
        recipe: "layered-architecture-with-learning-loop",
        layout: "architecture/slide-01.layout.json",
        candidateLayout: "architecture/slide-01.layout.json",
        minimums: { bodyTextCharacters: 4, nativeElements: 2 },
        requiredObjectPrefixes: ["compound-core", "compound-input-"],
      }],
    }),
    "utf8",
  );

  const report = await evaluateGoldenRegression({
    registryPath: path.join(registryDir, "registry.json"),
    layoutsDir: candidateDir,
  });

  assert.equal(report.summary.cases, 1);
  assert.equal(report.summary.passed, 1);
  assert.equal(
    report.results[0].layoutPath,
    path.join(candidateDir, "architecture", "slide-01.layout.json"),
  );
});

test("candidate manifest applies only matching recipe baselines", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "starter-golden-candidate-"));
  const registryDir = path.join(root, "registry");
  const candidateDir = path.join(root, "candidate");
  await fs.mkdir(path.join(registryDir, "architecture"), { recursive: true });
  await fs.mkdir(candidateDir, { recursive: true });

  const golden = layout(["compound-core", "compound-input-1"], "十分な本文");
  const candidate = layout(["compound-core", "compound-input-1"], "十分な本文");
  await fs.writeFile(
    path.join(registryDir, "architecture", "slide-01.layout.json"),
    JSON.stringify(golden),
    "utf8",
  );
  await fs.writeFile(path.join(candidateDir, "slide-01.layout.json"), JSON.stringify(candidate), "utf8");
  await fs.writeFile(
    path.join(registryDir, "registry.json"),
    JSON.stringify({
      comparisonPolicy: "any-applicable-baseline",
      entries: [{
        id: "STARTER-01",
        recipe: "layered-architecture-with-learning-loop",
        applicability: { recipes: ["layered-architecture-with-learning-loop"] },
        layout: "architecture/slide-01.layout.json",
        minimums: { bodyTextCharacters: 4, nativeElements: 2 },
        requiredObjectPrefixes: ["compound-core", "compound-input-"],
      }],
    }),
    "utf8",
  );
  await fs.writeFile(
    path.join(candidateDir, "build.manifest.json"),
    JSON.stringify({
      slides: [{
        slide: 1,
        id: "candidate-architecture",
        pattern: "layered-architecture-with-learning-loop",
        layout: "slide-01.layout.json",
      }],
    }),
    "utf8",
  );

  const report = await evaluateCandidateManifest({
    registryPath: path.join(registryDir, "registry.json"),
    candidateManifestPath: path.join(candidateDir, "build.manifest.json"),
  });

  assert.deepEqual(report.summary, {
    slides: 1,
    applicable: 1,
    passed: 1,
    failed: 0,
    notApplicable: 0,
  });
  assert.equal(report.results[0].comparisons[0].id, "STARTER-01");
});

test("candidate manifest returns not-applicable without reading unrelated Golden assets", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "starter-golden-unmatched-"));
  const registryPath = path.join(root, "registry.json");
  const manifestPath = path.join(root, "build.manifest.json");
  await fs.writeFile(
    registryPath,
    JSON.stringify({
      entries: [{
        id: "STARTER-01",
        recipe: "layered-architecture-with-learning-loop",
        applicability: { recipes: ["layered-architecture-with-learning-loop"] },
        layout: "missing-golden.layout.json",
      }],
    }),
    "utf8",
  );
  await fs.writeFile(
    manifestPath,
    JSON.stringify({
      slides: [{
        slide: 1,
        id: "candidate-roadmap",
        pattern: "roadmap-with-execution-lanes",
        layout: "missing-candidate.layout.json",
      }],
    }),
    "utf8",
  );

  const report = await evaluateCandidateManifest({
    registryPath,
    candidateManifestPath: manifestPath,
  });

  assert.deepEqual(report.summary, {
    slides: 1,
    applicable: 0,
    passed: 0,
    failed: 0,
    notApplicable: 1,
  });
  assert.equal(report.results[0].status, "not-applicable");
});

test("multiple applicable Goldens use an any-baseline policy by default", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "starter-golden-multiple-"));
  const registryDir = path.join(root, "registry");
  const candidateDir = path.join(root, "candidate");
  await fs.mkdir(registryDir, { recursive: true });
  await fs.mkdir(candidateDir, { recursive: true });

  await fs.writeFile(
    path.join(registryDir, "strict.layout.json"),
    JSON.stringify(layout(["compound-core", "compound-input-1", "compound-input-2", "compound-input-3"], "長い基準本文")),
    "utf8",
  );
  await fs.writeFile(
    path.join(registryDir, "balanced.layout.json"),
    JSON.stringify(layout(["compound-core", "compound-input-1"], "十分な本文")),
    "utf8",
  );
  await fs.writeFile(
    path.join(candidateDir, "slide-01.layout.json"),
    JSON.stringify(layout(["compound-core", "compound-input-1"], "十分な本文")),
    "utf8",
  );
  await fs.writeFile(
    path.join(registryDir, "registry.json"),
    JSON.stringify({
      comparisonPolicy: "any-applicable-baseline",
      retentionThresholds: { textCharacters: 0.8, nativeElements: 0.8 },
      entries: [
        {
          id: "STRICT",
          recipe: "layered-architecture-with-learning-loop",
          layout: "strict.layout.json",
          minimums: { bodyTextCharacters: 1, nativeElements: 1 },
          requiredObjectPrefixes: ["compound-core"],
        },
        {
          id: "BALANCED",
          recipe: "layered-architecture-with-learning-loop",
          layout: "balanced.layout.json",
          minimums: { bodyTextCharacters: 1, nativeElements: 1 },
          requiredObjectPrefixes: ["compound-core"],
        },
      ],
    }),
    "utf8",
  );
  await fs.writeFile(
    path.join(candidateDir, "build.manifest.json"),
    JSON.stringify({
      slides: [{
        slide: 1,
        id: "candidate-architecture",
        pattern: "layered-architecture-with-learning-loop",
        layout: "slide-01.layout.json",
      }],
    }),
    "utf8",
  );

  const report = await evaluateCandidateManifest({
    registryPath: path.join(registryDir, "registry.json"),
    candidateManifestPath: path.join(candidateDir, "build.manifest.json"),
  });

  assert.equal(report.results[0].status, "passed");
  assert.deepEqual(
    report.results[0].comparisons.map((comparison) => comparison.passed),
    [false, true],
  );
});
