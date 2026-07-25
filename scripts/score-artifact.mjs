import fs from "node:fs/promises";
import path from "node:path";
import { parseArgs, readJson, writeJson } from "./lib/runtime.mjs";
import { analyzeStructureDensity } from "./lib/structure-density.mjs";

function collect(layouts) {
  const summary = { slides: layouts.length, nativeShapes: 0, images: 0, fonts: new Set(), offSlide: 0, negativeSize: 0, roundedRectangles: 0, lowBodyFont: 0, estimatedTextOverflow: 0 };
  for (const layout of layouts) {
    const frame = layout.slide?.frame || { left: 0, top: 0, width: 1920, height: 1080 };
    for (const element of layout.elements || []) {
      if (element.kind === "image") summary.images += 1;
      if (element.kind === "shape") summary.nativeShapes += 1;
      const [x = 0, y = 0, w = 0, h = 0] = element.bbox || [];
      if (w < 0 || h < 0) summary.negativeSize += 1;
      if (x < frame.left - 0.5 || y < frame.top - 0.5 || x + w > frame.left + frame.width + 0.5 || y + h > frame.top + frame.height + 0.5) summary.offSlide += 1;
      if (/roundrect|round1rect|round2diagrect/iu.test(String(element.geometry || ""))) summary.roundedRectangles += 1;
      const font = element.resolvedTextStyle?.typeface;
      if (font) summary.fonts.add(font);
      const fontSize = Number(element.resolvedFontSize || element.resolvedTextStyle?.fontSize || 0);
      const semanticName = String(element.name || "");
      const compactChartLabel = /(?:chart|bar|line|diverging|waterfall|grid|axis|year|unit|legend)/iu.test(semanticName);
      const minimumBodyFont = compactChartLabel ? 10 : 13;
      if (element.text && y >= 238 && y <= 925 && fontSize > 0 && fontSize < minimumBodyFont) summary.lowBodyFont += 1;
      const lineCount = Number(element.textLayout?.lineCount || 0);
      const insets = element.resolvedTextStyle?.insets || {};
      const available = Math.max(0, h - Number(insets.top || 0) - Number(insets.bottom || 0));
      if (element.text && fontSize > 0 && lineCount > 0 && lineCount * fontSize * 1.18 > available + 3) summary.estimatedTextOverflow += 1;
    }
  }
  summary.fonts = [...summary.fonts].sort();
  return summary;
}

function score(summary, geometryQa, powerPointStatus, structureDensity) {
  const findings = [];
  const warnings = [];
  let total = 100;
  if (summary.images > 0) { total -= 20; findings.push("Raster images present"); }
  if (summary.fonts.some((font) => font !== "Noto Sans JP")) { total -= 15; findings.push("Non-Noto font present"); }
  if (summary.offSlide > 0 || summary.negativeSize > 0) { total -= 20; findings.push("Off-slide or invalid geometry present"); }
  if (summary.roundedRectangles > 0) { total -= Math.min(10, summary.roundedRectangles * 2); findings.push("Rounded rectangles present"); }
  if (summary.lowBodyFont > 0) { total -= Math.min(10, summary.lowBodyFont); findings.push("Small body text present"); }
  if (summary.estimatedTextOverflow > 0) { total -= Math.min(15, summary.estimatedTextOverflow * 2); findings.push("Possible text overflow markers"); }
  if ((geometryQa?.summary?.errors || 0) > 0) { total -= 20; findings.push("Geometry QA errors present"); }
  if (powerPointStatus !== "passed") total -= 5;
  if (structureDensity) {
    const structurePenalty = Math.ceil(Math.max(0, 100 - Number(structureDensity.summary?.score || 0)) * 0.5);
    total -= structurePenalty;
    if ((structureDensity.summary?.warnings || 0) > 0) {
      warnings.push(`Structure density warnings: ${structureDensity.summary.warnings}`);
    }
    if (structureDensity.summary?.passed === false) findings.push("Structure density gate failed");
  }
  return {
    total: Math.max(0, total),
    target: 85,
    passed: total >= 85 && findings.length === 0,
    findings,
    warnings,
  };
}

export async function createProofPack({
  outDir,
  basename,
  powerPointStatus = "not-performed",
  blueprintPath = null,
}) {
  const layoutFiles = (await fs.readdir(outDir)).filter((name) => /^slide-\d+\.layout\.json$/u.test(name)).sort();
  const layouts = await Promise.all(layoutFiles.map((name) => readJson(path.join(outDir, name))));
  const artifactSummary = collect(layouts);
  let blueprint = null;
  if (blueprintPath) {
    try { blueprint = await readJson(path.resolve(blueprintPath)); } catch { /* optional for legacy diagnostics */ }
  }
  const structureDensity = analyzeStructureDensity(layouts, blueprint);
  await writeJson(path.join(outDir, "structure-density.json"), structureDensity);
  let geometryQa = null;
  try { geometryQa = await readJson(path.join(outDir, "qa", "consulting-slide-qa.json")); } catch { /* optional */ }
  const quality = score(artifactSummary, geometryQa, powerPointStatus, structureDensity);
  const report = {
    schema: "consulting-slide-proof-pack/v1",
    generatedAt: new Date().toISOString(),
    artifact: path.join(outDir, `${basename}.pptx`),
    artifactSummary,
    structureDensity: structureDensity.summary,
    geometryQa: geometryQa?.summary || null,
    powerPointRoundTrip: powerPointStatus,
    quality,
  };
  await writeJson(path.join(outDir, "proof-pack.json"), report);
  const lines = [
    `Slides ${artifactSummary.slides}; native shapes ${artifactSummary.nativeShapes}; raster ${artifactSummary.images}`,
    `Fonts ${artifactSummary.fonts.join(", ") || "none"}; rounded rectangles ${artifactSummary.roundedRectangles}; body text below 13pt ${artifactSummary.lowBodyFont}`,
    `Structure density ${structureDensity.summary.score}/100; warnings ${structureDensity.summary.warnings}; errors ${structureDensity.summary.errors}`,
    `Off-slide ${artifactSummary.offSlide}; invalid geometry ${artifactSummary.negativeSize}; estimated overflow ${artifactSummary.estimatedTextOverflow}; connector QA errors ${geometryQa?.summary?.errors ?? "not-run"}`,
    `PowerPoint desktop round-trip: ${powerPointStatus}`,
  ];
  await fs.writeFile(path.join(outDir, "proof-pack.md"), `${lines.map((line) => `- ${line}`).join("\n")}\n`, "utf8");
  return report;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.outdir || !args.basename) throw new Error("Usage: score-artifact.mjs --outdir <directory> --basename <name> [--blueprint <blueprint.json>] [--powerpoint passed|failed|not-performed]");
  const report = await createProofPack({
    outDir: path.resolve(String(args.outdir)),
    basename: String(args.basename),
    powerPointStatus: String(args.powerpoint || "not-performed"),
    blueprintPath: args.blueprint ? path.resolve(String(args.blueprint)) : null,
  });
  process.stdout.write(`${JSON.stringify(report.quality, null, 2)}\n`);
}

if (path.resolve(process.argv[1] || "") === path.resolve(new URL(import.meta.url).pathname.replace(/^\/(?:[A-Za-z]:)/u, (value) => value.slice(1)))) {
  main().catch((error) => { console.error(error); process.exitCode = 1; });
}
