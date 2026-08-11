import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { buildDeck } from "./build-pptx.mjs";
import { resolveArtifactTool } from "./lib/runtime.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("portable runtime builds every published blueprint example", async (context) => {
  const resolved = await resolveArtifactTool({ env: {}, execPath: process.execPath });
  assert.match(resolved.path, /portable-artifact-tool\.mjs$/u);

  const outputRoot = await fs.mkdtemp(path.join(os.tmpdir(), "portable-artifact-examples-"));
  context.after(() => fs.rm(outputRoot, { recursive: true, force: true }));
  const examples = (await fs.readdir(path.join(ROOT, "examples")))
    .filter((name) => name.endsWith(".blueprint.json"))
    .sort();
  assert.ok(examples.length >= 7);

  for (const filename of examples) {
    const basename = filename.replace(/\.blueprint\.json$/u, "");
    const outDir = path.join(outputRoot, basename);
    const manifest = await buildDeck({
      blueprintPath: path.join(ROOT, "examples", filename),
      outDir,
      basename,
    });
    assert.ok(manifest.slides.length >= 1, filename);
    const pptx = await fs.readFile(path.join(outDir, `${basename}.pptx`));
    assert.equal(pptx.subarray(0, 2).toString("ascii"), "PK", filename);
    for (const [index] of manifest.slides.entries()) {
      const slideNumber = String(index + 1).padStart(2, "0");
      const png = await fs.readFile(path.join(outDir, `slide-${slideNumber}.png`));
      assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", filename);
      const layout = JSON.parse(await fs.readFile(path.join(outDir, `slide-${slideNumber}.layout.json`), "utf8"));
      assert.ok(layout.elements.length > 0, filename);
      assert.ok(layout.elements.some((element) => element.text), filename);
    }
  }
});
