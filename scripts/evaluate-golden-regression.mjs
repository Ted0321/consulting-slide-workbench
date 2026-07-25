import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, readJson, writeJson } from "./lib/runtime.mjs";

function walk(node, values = []) {
  if (node == null) return values;
  if (Array.isArray(node)) {
    for (const item of node) walk(item, values);
    return values;
  }
  if (typeof node === "object") {
    values.push(node);
    for (const value of Object.values(node)) walk(value, values);
  }
  return values;
}

function bodyTextCharacters(layout) {
  return (layout.elements || [])
    .filter((element) => {
      const [, y = 0, , h = 0] = element.bbox || [];
      return y >= 220 && y + h <= 925;
    })
    .map((element) => String(element.text || ""))
    .join("")
    .replace(/\s/gu, "")
    .length;
}

function entryRecipes(entry) {
  const configured = entry.applicability?.recipes;
  if (Array.isArray(configured) && configured.length > 0) return configured;
  return entry.recipe ? [entry.recipe] : [];
}

async function compareLayoutToGolden({
  layout,
  layoutPath,
  entry,
  registry,
  registryDir,
}) {
  const nodes = walk(layout);
  const names = nodes.map((node) => String(node.name || "")).filter(Boolean);
  const candidateBodyTextCharacters = bodyTextCharacters(layout);
  const nativeElements = names.length;
  const goldenLayout = await readJson(path.resolve(registryDir, entry.layout));
  const goldenNames = walk(goldenLayout).map((node) => String(node.name || "")).filter(Boolean);
  const goldenTextCharacters = bodyTextCharacters(goldenLayout);
  const textRetention = goldenTextCharacters ? candidateBodyTextCharacters / goldenTextCharacters : 1;
  const elementRetention = goldenNames.length ? nativeElements / goldenNames.length : 1;
  const retentionThresholds = {
    ...registry.retentionThresholds,
    ...entry.retentionThresholds,
  };
  const retentionChecks = {
    textCharacters: {
      actual: Number(textRetention.toFixed(3)),
      minimum: retentionThresholds.textCharacters ?? 0.82,
      passed: textRetention >= (retentionThresholds.textCharacters ?? 0.82),
    },
    nativeElements: {
      actual: Number(elementRetention.toFixed(3)),
      minimum: retentionThresholds.nativeElements ?? 0.8,
      passed: elementRetention >= (retentionThresholds.nativeElements ?? 0.8),
    },
  };
  const prefixChecks = (entry.requiredObjectPrefixes || []).map((prefix) => ({
    prefix,
    passed: names.some((name) => name.startsWith(prefix) || name === prefix),
  }));
  const checks = {
    bodyTextCharacters: {
      actual: candidateBodyTextCharacters,
      minimum: entry.minimums?.bodyTextCharacters ?? 0,
      passed: candidateBodyTextCharacters >= (entry.minimums?.bodyTextCharacters ?? 0),
    },
    nativeElements: {
      actual: nativeElements,
      minimum: entry.minimums?.nativeElements ?? 0,
      passed: nativeElements >= (entry.minimums?.nativeElements ?? 0),
    },
    requiredObjectPrefixes: prefixChecks,
    goldenRetention: retentionChecks,
  };
  const passed =
    checks.bodyTextCharacters.passed &&
    checks.nativeElements.passed &&
    retentionChecks.textCharacters.passed &&
    retentionChecks.nativeElements.passed &&
    prefixChecks.every((item) => item.passed);
  return {
    id: entry.id,
    recipe: entry.recipe,
    layoutPath,
    status: passed ? "passed" : "failed",
    passed,
    checks,
  };
}

export async function evaluateGoldenRegression({ registryPath, layoutsDir, outPath }) {
  const registry = await readJson(registryPath);
  const registryDir = path.dirname(path.resolve(registryPath));
  const results = [];
  for (let index = 0; index < registry.entries.length; index += 1) {
    const entry = registry.entries[index];
    const layoutPath = entry.candidateLayout
      ? path.resolve(layoutsDir, entry.candidateLayout)
      : path.join(layoutsDir, `slide-${String(index + 1).padStart(2, "0")}.layout.json`);
    const layout = await readJson(layoutPath);
    results.push(await compareLayoutToGolden({
      layout,
      layoutPath,
      entry,
      registry,
      registryDir,
    }));
  }
  const report = {
    schema: "consulting-slide-golden-regression/v1",
    mode: "registry-self-check",
    generatedAt: new Date().toISOString(),
    summary: {
      cases: results.length,
      passed: results.filter((item) => item.passed).length,
      failed: results.filter((item) => !item.passed).length,
    },
    results,
  };
  if (outPath) await writeJson(outPath, report);
  return report;
}

export async function evaluateCandidateManifest({
  registryPath,
  candidateManifestPath,
  outPath,
}) {
  const registry = await readJson(registryPath);
  const registryDir = path.dirname(path.resolve(registryPath));
  const manifest = await readJson(candidateManifestPath);
  const manifestDir = path.dirname(path.resolve(candidateManifestPath));
  if (!Array.isArray(manifest.slides) || manifest.slides.length === 0) {
    throw new Error(`Candidate manifest has no slides: ${candidateManifestPath}`);
  }
  const comparisonPolicy = registry.comparisonPolicy || "any-applicable-baseline";
  const results = [];
  for (const [index, slide] of manifest.slides.entries()) {
    const recipe = String(slide.pattern || slide.recipe || "");
    const applicableEntries = registry.entries.filter((entry) => entryRecipes(entry).includes(recipe));
    if (applicableEntries.length === 0) {
      results.push({
        slide: slide.slide ?? index + 1,
        id: slide.id || `slide-${index + 1}`,
        recipe,
        status: "not-applicable",
        passed: null,
        reason: "no-registered-golden-for-recipe",
        comparisons: [],
      });
      continue;
    }
    const layoutPath = path.isAbsolute(slide.layout)
      ? slide.layout
      : path.resolve(manifestDir, slide.layout);
    const layout = await readJson(layoutPath);
    const comparisons = [];
    for (const entry of applicableEntries) {
      comparisons.push(await compareLayoutToGolden({
        layout,
        layoutPath,
        entry,
        registry,
        registryDir,
      }));
    }
    const passed = comparisonPolicy === "all-applicable-baselines"
      ? comparisons.every((comparison) => comparison.passed)
      : comparisons.some((comparison) => comparison.passed);
    results.push({
      slide: slide.slide ?? index + 1,
      id: slide.id || `slide-${index + 1}`,
      recipe,
      status: passed ? "passed" : "failed",
      passed,
      comparisonPolicy,
      comparisons,
    });
  }
  const report = {
    schema: "consulting-slide-golden-regression/v1",
    mode: "candidate-manifest",
    generatedAt: new Date().toISOString(),
    candidateManifest: path.resolve(candidateManifestPath),
    summary: {
      slides: results.length,
      applicable: results.filter((item) => item.status !== "not-applicable").length,
      passed: results.filter((item) => item.status === "passed").length,
      failed: results.filter((item) => item.status === "failed").length,
      notApplicable: results.filter((item) => item.status === "not-applicable").length,
    },
    results,
  };
  if (outPath) await writeJson(outPath, report);
  return report;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.registry || (!args.layouts && !args["candidate-manifest"])) {
    throw new Error("Usage: evaluate-golden-regression.mjs --registry <registry.json> (--candidate-manifest <build.manifest.json> | --layouts <directory>) [--out <report.json>]");
  }
  const report = args["candidate-manifest"]
    ? await evaluateCandidateManifest({
      registryPath: path.resolve(String(args.registry)),
      candidateManifestPath: path.resolve(String(args["candidate-manifest"])),
      outPath: args.out ? path.resolve(String(args.out)) : null,
    })
    : await evaluateGoldenRegression({
      registryPath: path.resolve(String(args.registry)),
      layoutsDir: path.resolve(String(args.layouts)),
      outPath: args.out ? path.resolve(String(args.out)) : null,
    });
  process.stdout.write(`${JSON.stringify(report.summary, null, 2)}\n`);
  if (report.summary.failed > 0) process.exitCode = 2;
}

if (path.resolve(process.argv[1] || "") === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
