import fs from "node:fs/promises";
import path from "node:path";
import { loadArtifactTool, parseArgs, writeBlob } from "../lib/runtime.mjs";
import { analyzeSlideLayout, enrichLayoutGeometry } from "./geometry.mjs";

function collectFonts(layout) {
  const fonts = new Set();
  for (const element of layout.elements ?? []) {
    for (const paragraph of element.paragraphs ?? []) {
      if (paragraph.resolvedTextStyle?.typeface) fonts.add(paragraph.resolvedTextStyle.typeface);
      for (const run of paragraph.runs ?? []) {
        if (run.typeface) fonts.add(run.typeface);
      }
    }
  }
  return [...fonts].sort();
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.pptx || !args.workspace) {
    throw new Error("Usage: run.mjs --pptx <deck.pptx> --workspace <qa-dir> [--rules <rules.json>] [--out <report.json>] [--fail-on warning|error]");
  }
  const pptxPath = path.resolve(String(args.pptx));
  const workspace = path.resolve(String(args.workspace));
  const layoutDir = path.join(workspace, "layout");
  const renderDir = path.join(workspace, "render");
  await fs.mkdir(layoutDir, { recursive: true });
  await fs.mkdir(renderDir, { recursive: true });
  const rules = args.rules ? JSON.parse(await fs.readFile(path.resolve(String(args.rules)), "utf8")) : {};
  const { FileBlob, PresentationFile } = await loadArtifactTool();
  const presentation = await PresentationFile.importPptx(await FileBlob.load(pptxPath));
  const slides = Array.isArray(presentation.slides?.items)
    ? presentation.slides.items
    : Array.from({ length: presentation.slides.count }, (_, index) => presentation.slides.getItem(index));
  const slideReports = [];
  const fontFamilies = new Set();
  let imageCount = 0;
  let nativeShapeCount = 0;
  let autoFitShrinkCount = 0;

  for (const [index, slide] of slides.entries()) {
    const stem = `slide-${String(index + 1).padStart(2, "0")}`;
    const layoutText = await (await slide.export({ format: "layout" })).text();
    const layout = enrichLayoutGeometry(JSON.parse(layoutText), (aid) => presentation.resolve(aid));
    await fs.writeFile(path.join(layoutDir, `${stem}.layout.json`), `${JSON.stringify(layout, null, 2)}\n`, "utf8");
    if (!args["no-render"]) {
      await writeBlob(path.join(renderDir, `${stem}.png`), await presentation.export({ slide, format: "png", scale: 1.5 }));
    }
    const geometry = analyzeSlideLayout(layout, rules, index + 1);
    for (const font of collectFonts(layout)) fontFamilies.add(font);
    imageCount += (layout.elements ?? []).filter((element) => element.kind === "image").length;
    nativeShapeCount += (layout.elements ?? []).filter((element) => element.kind === "shape").length;
    autoFitShrinkCount += (layoutText.match(/"autoFitScale"\s*:\s*0\./gu) ?? []).length;
    slideReports.push(geometry);
  }

  const findings = slideReports.flatMap((report) => report.findings);
  const errors = findings.filter((finding) => finding.severity === "error").length;
  const warnings = findings.filter((finding) => finding.severity === "warning").length;
  const report = {
    schema: "consulting-slide-qa/v1",
    pptx: pptxPath,
    generatedAt: new Date().toISOString(),
    summary: {
      slides: slides.length,
      nativeShapes: nativeShapeCount,
      images: imageCount,
      fontFamilies: [...fontFamilies].sort(),
      autoFitShrinkMarkers: autoFitShrinkCount,
      relationshipLabels: slideReports.reduce((sum, item) => sum + item.summary.relationshipLabels, 0),
      errors,
      warnings,
      passed: errors === 0,
    },
    slides: slideReports,
  };
  const reportPath = path.resolve(String(args.out ?? path.join(workspace, "consulting-slide-qa.json")));
  await fs.writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  const summaryLines = [
    `PPTX: ${pptxPath}`,
    `Slides: ${report.summary.slides}`,
    `Native shapes: ${report.summary.nativeShapes}`,
    `Images: ${report.summary.images}`,
    `Fonts: ${report.summary.fontFamilies.join(", ") || "none"}`,
    `Relationship labels: ${report.summary.relationshipLabels}`,
    `Errors: ${errors}`,
    `Warnings: ${warnings}`,
    `Result: ${report.summary.passed ? "PASS" : "FAIL"}`,
  ];
  await fs.writeFile(path.join(workspace, "visual-qa.txt"), `${summaryLines.join("\n")}\n`, "utf8");
  process.stdout.write(`${JSON.stringify(report.summary, null, 2)}\n`);
  const failOn = String(args["fail-on"] ?? "error").toLowerCase();
  if (errors > 0 || (failOn === "warning" && warnings > 0)) process.exitCode = 2;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
