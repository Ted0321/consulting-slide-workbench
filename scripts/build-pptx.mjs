import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { addFixedFrame, C, H, W } from "./lib/primitives.mjs";
import { renderers } from "./lib/renderers.mjs";
import { compoundRenderers } from "./lib/compound-renderers.mjs";
import { inspectDeckLayoutDiversity } from "./lib/deck-layout-diversity.mjs";
import { createLayoutFingerprint } from "./lib/layout-fingerprint.mjs";
import {
  layoutVariantSignature,
  resolveLayoutVariant,
  variantsForRecipe,
} from "./lib/layout-variants.mjs";
import { loadArtifactTool, parseArgs, readJson, writeBlob, writeJson } from "./lib/runtime.mjs";
import { validateBlueprint } from "./validate-blueprint.mjs";

export async function buildDeck({ blueprintPath, outDir, basename = "consulting-slide" }) {
  const blueprint = await readJson(blueprintPath);
  const validation = validateBlueprint(blueprint);
  if (!validation.summary.passed) throw new Error(`Blueprint validation failed: ${JSON.stringify(validation.errors)}`);
  const { Presentation, PresentationFile } = await loadArtifactTool();
  const presentation = Presentation.create({ slideSize: { width: W, height: H } });
  const slideArtifacts = [];
  await fs.mkdir(outDir, { recursive: true });
  for (const [index, spec] of blueprint.deck.slides.entries()) {
    const slide = presentation.slides.add();
    slide.background.fill = C.white;
    const isCompound = blueprint.schemaVersion === "consulting-slide-blueprint/v2";
    addFixedFrame(slide, spec, blueprint.deck.deckLabel, { blueprintVersion: isCompound ? "v2" : "v1" });
    const rendererKey = isCompound ? spec.composition.recipe : spec.pattern;
    const renderer = isCompound ? compoundRenderers[rendererKey] : renderers[rendererKey];
    if (!renderer) throw new Error(`No renderer for pattern or recipe: ${rendererKey}`);
    renderer(slide, isCompound ? spec : spec.content);
    const stem = `slide-${String(index + 1).padStart(2, "0")}`;
    const previewPath = path.join(outDir, `${stem}.png`);
    const layoutPath = path.join(outDir, `${stem}.layout.json`);
    await writeBlob(previewPath, await presentation.export({ slide, format: "png", scale: 1.5 }));
    const layoutText = await (await slide.export({ format: "layout" })).text();
    await fs.writeFile(layoutPath, layoutText, "utf8");
    const supportedVariants = isCompound ? variantsForRecipe(rendererKey) : [];
    const layoutVariant = supportedVariants.length
      ? resolveLayoutVariant(spec, rendererKey)
      : isCompound ? spec.composition.layoutVariant || null : null;
    const signature = layoutVariant ? layoutVariantSignature(rendererKey, layoutVariant) : null;
    const fingerprint = createLayoutFingerprint(JSON.parse(layoutText), { signature });
    slideArtifacts.push({
      slide: index + 1,
      id: spec.id,
      pattern: rendererKey,
      layoutVariant,
      preview: previewPath,
      layout: layoutPath,
      fingerprint,
    });
  }
  const layoutDiversity = inspectDeckLayoutDiversity(
    slideArtifacts.map((item) => ({
      slide: item.slide,
      id: item.id,
      recipe: item.pattern,
      variant: item.layoutVariant,
      fingerprint: item.fingerprint,
    })),
  );
  await writeJson(path.join(outDir, `${basename}.layout-diversity.json`), layoutDiversity);
  const pptxPath = path.join(outDir, `${basename}.pptx`);
  await (await PresentationFile.exportPptx(presentation)).save(pptxPath);
  const generatedInspect = `${pptxPath}.inspect.ndjson`;
  const inspectPath = path.join(outDir, `${basename}.inspect.ndjson`);
  try {
    await fs.rename(generatedInspect, inspectPath);
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
  const manifest = {
    schema: isCompoundBlueprint(blueprint) ? "consulting-slide-build/v2" : "consulting-slide-build/v1",
    generatedAt: new Date().toISOString(),
    blueprint: path.resolve(blueprintPath),
    output: pptxPath,
    slideSize: { width: W, height: H },
    font: "Noto Sans JP",
    slides: slideArtifacts,
    layoutDiversity,
    promptOnly: false,
    nativeEditable: true,
  };
  await writeJson(path.join(outDir, `${basename}.manifest.json`), manifest);
  return manifest;
}

function isCompoundBlueprint(blueprint) {
  return blueprint.schemaVersion === "consulting-slide-blueprint/v2";
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.blueprint || !args.outdir) throw new Error("Usage: build-pptx.mjs --blueprint <blueprint.json> --outdir <directory> [--basename name]");
  const manifest = await buildDeck({ blueprintPath: path.resolve(String(args.blueprint)), outDir: path.resolve(String(args.outdir)), basename: String(args.basename || "consulting-slide") });
  process.stdout.write(`${JSON.stringify({ output: manifest.output, slides: manifest.slides.length }, null, 2)}\n`);
}

if (path.resolve(process.argv[1] || "") === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
