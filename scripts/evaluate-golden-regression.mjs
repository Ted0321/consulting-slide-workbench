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

export async function evaluateGoldenRegression({ registryPath, layoutsDir, outPath }) {
  const registry = await readJson(registryPath);
  const registryDir = path.dirname(path.resolve(registryPath));
  const results = [];
  for (let index = 0; index < registry.entries.length; index += 1) {
    const entry = registry.entries[index];
    const layoutPath = path.join(layoutsDir, `slide-${String(index + 1).padStart(2, "0")}.layout.json`);
    const layout = await readJson(layoutPath);
    const nodes = walk(layout);
    const names = nodes.map((node) => String(node.name || "")).filter(Boolean);
    const candidateBodyTextCharacters = bodyTextCharacters(layout);
    const nativeElements = names.length;
    const goldenLayout = await readJson(path.resolve(registryDir, entry.layout));
    const goldenNames = walk(goldenLayout).map((node) => String(node.name || "")).filter(Boolean);
    const goldenTextCharacters = bodyTextCharacters(goldenLayout);
    const textRetention = goldenTextCharacters ? candidateBodyTextCharacters / goldenTextCharacters : 1;
    const elementRetention = goldenNames.length ? nativeElements / goldenNames.length : 1;
    const retentionChecks = {
      textCharacters: {
        actual: Number(textRetention.toFixed(3)),
        minimum: registry.retentionThresholds?.textCharacters ?? 0.82,
        passed: textRetention >= (registry.retentionThresholds?.textCharacters ?? 0.82),
      },
      nativeElements: {
        actual: Number(elementRetention.toFixed(3)),
        minimum: registry.retentionThresholds?.nativeElements ?? 0.8,
        passed: elementRetention >= (registry.retentionThresholds?.nativeElements ?? 0.8),
      },
    };
    const prefixChecks = entry.requiredObjectPrefixes.map((prefix) => ({
      prefix,
      passed: names.some((name) => name.startsWith(prefix) || name === prefix),
    }));
    const checks = {
      bodyTextCharacters: {
        actual: candidateBodyTextCharacters,
        minimum: entry.minimums.bodyTextCharacters,
        passed: candidateBodyTextCharacters >= entry.minimums.bodyTextCharacters,
      },
      nativeElements: {
        actual: nativeElements,
        minimum: entry.minimums.nativeElements,
        passed: nativeElements >= entry.minimums.nativeElements,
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
    results.push({ id: entry.id, recipe: entry.recipe, layoutPath, passed, checks });
  }
  const report = {
    schema: "consulting-slide-golden-regression/v1",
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

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.registry || !args.layouts) {
    throw new Error("Usage: evaluate-golden-regression.mjs --registry <registry.json> --layouts <directory> [--out <report.json>]");
  }
  const report = await evaluateGoldenRegression({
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
