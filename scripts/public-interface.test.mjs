import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const skillRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const interfacePath = path.join(skillRoot, "references", "public-interface-v1.json");
const publicInterface = JSON.parse(fs.readFileSync(interfacePath, "utf8"));

function resolvePublicReference(relativePath) {
  assert.equal(path.isAbsolute(relativePath), false, `${relativePath} must be relative`);
  const resolved = path.resolve(skillRoot, relativePath);
  assert.equal(
    resolved.startsWith(`${skillRoot}${path.sep}`),
    true,
    `${relativePath} must stay inside the Skill`
  );
  assert.equal(fs.existsSync(resolved), true, `${relativePath} must exist`);
  return resolved;
}

function readSchema(contract) {
  const schema = JSON.parse(fs.readFileSync(resolvePublicReference(contract.file), "utf8"));
  assert.equal(schema.properties.schemaVersion.const, contract.current);
  return schema;
}

test("public interface fixes the current prompt without changing its layered source", () => {
  assert.equal(publicInterface.schemaVersion, "consulting-slide-public-interface/v1");
  assert.equal(publicInterface.prompt.current, "prompt-a/v3.3");
  assert.equal(publicInterface.prompt.compatibility.emit, "prompt-a/v3.3");
  resolvePublicReference(publicInterface.prompt.entry);
  resolvePublicReference(publicInterface.prompt.base);
  resolvePublicReference(publicInterface.prompt.systemOverlay);
});

test("public interface emits Blueprint v2 and reads Blueprint v1 only for compatibility", () => {
  const blueprint = publicInterface.schemas.blueprint;
  assert.equal(blueprint.current, "consulting-slide-blueprint/v2");
  assert.equal(blueprint.emit, "consulting-slide-blueprint/v2");
  assert.deepEqual(blueprint.read, [
    "consulting-slide-blueprint/v1",
    "consulting-slide-blueprint/v2"
  ]);
  readSchema(blueprint);

  const legacySchema = JSON.parse(
    fs.readFileSync(resolvePublicReference(blueprint.legacy.file), "utf8")
  );
  assert.equal(legacySchema.properties.schemaVersion.const, blueprint.legacy.version);
});

test("all public schema contracts resolve to matching schema identifiers", () => {
  for (const name of [
    "candidateSet",
    "evidenceLedger",
    "evidencePacket",
    "evidenceVerdict"
  ]) {
    readSchema(publicInterface.schemas[name]);
  }
});

test("distribution conditions remain cumulative and Condition C requires PowerPoint", () => {
  assert.equal(publicInterface.conditions.A.name, "prompt-only");
  assert.equal(publicInterface.conditions.B.requires.includes("Condition A"), true);
  assert.equal(publicInterface.conditions.C.requires.includes("Condition B"), true);
  assert.equal(
    publicInterface.conditions.C.requires.includes("PowerPoint round-trip"),
    true
  );
});

test("Prompt, Blueprint, and renderer responsibilities remain separate", () => {
  assert.match(publicInterface.boundaries.prompt.join(" "), /Do not decide coordinates/);
  assert.match(publicInterface.boundaries.blueprint.join(" "), /Do not carry pixel coordinates/);
  assert.match(publicInterface.boundaries.renderer.join(" "), /Own coordinates/);
  assert.match(publicInterface.boundaries.golden.join(" "), /outside normal authoring/);
  assert.match(publicInterface.boundaries.golden.join(" "), /not-applicable/);
});
