import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GENERATION_FILES = [
  "scripts/build-pptx.mjs",
  "scripts/run-pipeline.mjs",
  "scripts/run-adaptive-pipeline.mjs",
  "scripts/run-layout-variant-pipeline.mjs",
  "scripts/lib/renderers.mjs",
  "scripts/lib/compound-renderers.mjs",
];

test("normal generation code cannot import or reference Golden assets", async () => {
  for (const relativePath of GENERATION_FILES) {
    const source = await fs.readFile(path.join(ROOT, relativePath), "utf8");
    assert.doesNotMatch(source, /starter-goldens/iu, relativePath);
    assert.doesNotMatch(source, /evaluate-golden-regression/iu, relativePath);
    assert.doesNotMatch(source, /golden master/iu, relativePath);
  }
});
