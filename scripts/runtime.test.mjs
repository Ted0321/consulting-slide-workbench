import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  artifactToolCandidates,
  ensureOwnedDirectory,
  inspectOutputDirectory,
  removeOwnedDirectory,
  resolveArtifactTool,
} from "./lib/runtime.mjs";

test("artifactToolCandidates uses configured and executable-relative locations", () => {
  const filesystemRoot = path.parse(process.cwd()).root;
  const execPath = path.join(filesystemRoot, "codex", "node", "bin", "node");
  const nodeModules = path.join(filesystemRoot, "codex", "modules");
  const configuredTool = path.join(filesystemRoot, "public-runtime", "artifact_tool.mjs");
  const candidates = artifactToolCandidates({
    env: {
      CODEX_ARTIFACT_TOOL: configuredTool,
      CODEX_NODE_MODULES: nodeModules,
    },
    execPath,
  });
  assert.equal(candidates[0], configuredTool);
  assert.ok(candidates.includes(path.join(nodeModules, "@oai", "artifact-tool", "dist", "artifact_tool.mjs")));
  assert.ok(candidates.includes(path.resolve(path.dirname(execPath), "..", "node_modules", "@oai", "artifact-tool", "dist", "artifact_tool.mjs")));
});

test("owned output directories can be reused and removed", async (context) => {
  const parent = await fs.mkdtemp(path.join(os.tmpdir(), "consulting-slide-owned-"));
  context.after(() => fs.rm(parent, { recursive: true, force: true }));
  const output = path.join(parent, "qa");
  await ensureOwnedDirectory(output, { purpose: "geometry-qa" });
  await fs.writeFile(path.join(output, "report.json"), "{}\n", "utf8");
  await ensureOwnedDirectory(output, { purpose: "geometry-qa" });
  await removeOwnedDirectory(output, { purpose: "geometry-qa" });
  await assert.rejects(fs.access(output), { code: "ENOENT" });
});

test("non-empty unowned directories are never adopted or removed", async (context) => {
  const output = await fs.mkdtemp(path.join(os.tmpdir(), "consulting-slide-unowned-"));
  context.after(() => fs.rm(output, { recursive: true, force: true }));
  const sentinel = path.join(output, "keep.txt");
  await fs.writeFile(sentinel, "user content\n", "utf8");
  await assert.rejects(
    ensureOwnedDirectory(output, { purpose: "geometry-qa" }),
    { code: "OUTPUT_NOT_OWNED" },
  );
  await assert.rejects(
    removeOwnedDirectory(output, { purpose: "geometry-qa" }),
    { code: "OUTPUT_NOT_OWNED" },
  );
  assert.equal(await fs.readFile(sentinel, "utf8"), "user content\n");
});

test("filesystem roots are rejected as managed output", async () => {
  await assert.rejects(
    ensureOwnedDirectory(path.parse(process.cwd()).root, { purpose: "geometry-qa" }),
    { code: "UNSAFE_OUTPUT_PATH" },
  );
});

test("missing Artifact Tool returns actionable configuration guidance", async (context) => {
  const parent = await fs.mkdtemp(path.join(os.tmpdir(), "consulting-slide-missing-runtime-"));
  context.after(() => fs.rm(parent, { recursive: true, force: true }));
  await assert.rejects(
    resolveArtifactTool({
      env: { DISABLE_PORTABLE_ARTIFACT_TOOL: "1" },
      execPath: path.join(parent, "node", "bin", "node"),
    }),
    (error) => {
      assert.equal(error.code, "ARTIFACT_TOOL_UNAVAILABLE");
      assert.match(error.message, /CODEX_ARTIFACT_TOOL/u);
      assert.match(error.message, /CODEX_NODE_MODULES/u);
      assert.ok(error.candidates.length >= 2);
      return true;
    },
  );
});

test("output inspection is read-only and rejects non-empty unowned directories", async (context) => {
  const parent = await fs.mkdtemp(path.join(os.tmpdir(), "consulting-slide-output-inspection-"));
  context.after(() => fs.rm(parent, { recursive: true, force: true }));
  const newOutput = path.join(parent, "new-output");
  const fresh = await inspectOutputDirectory(newOutput);
  assert.equal(fresh.ready, true);
  assert.equal(fresh.state, "new");
  await assert.rejects(fs.access(newOutput), { code: "ENOENT" });

  const existing = path.join(parent, "existing");
  await fs.mkdir(existing);
  const sentinel = path.join(existing, "keep.txt");
  await fs.writeFile(sentinel, "preserve\n", "utf8");
  const occupied = await inspectOutputDirectory(existing);
  assert.equal(occupied.ready, false);
  assert.equal(occupied.code, "OUTPUT_NOT_EMPTY");
  assert.equal(await fs.readFile(sentinel, "utf8"), "preserve\n");
});
