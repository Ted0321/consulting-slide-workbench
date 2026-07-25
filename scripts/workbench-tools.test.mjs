import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { recommendTrack } from "./doctor.mjs";
import { scanPublicTree } from "./public-scan.mjs";
import { setupWorkspace } from "./setup.mjs";

test("recommendTrack selects reference only when node and Artifact Tool are ready", () => {
  assert.equal(recommendTrack({
    checks: {
      node: { passed: true },
      artifactTool: { passed: true },
    },
  }), "reference");
  assert.equal(recommendTrack({
    checks: {
      node: { passed: true },
      artifactTool: { passed: false },
    },
  }), "porting");
  assert.equal(recommendTrack({
    checks: {
      node: { passed: false },
      artifactTool: { passed: false },
    },
  }), "blocked");
});

test("setupWorkspace creates and reuses only its owned directory", async (context) => {
  const parent = await fs.mkdtemp(path.join(os.tmpdir(), "consulting-slide-workbench-"));
  context.after(() => fs.rm(parent, { recursive: true, force: true }));
  const workspace = path.join(parent, "workspace");
  const first = await setupWorkspace(workspace, { repositoryRoot: parent });
  const second = await setupWorkspace(workspace, { repositoryRoot: parent });
  assert.equal(first.workspace, second.workspace);
  assert.equal(JSON.parse(await fs.readFile(first.marker, "utf8")).owner, "consulting-slide-workbench");
});

test("setupWorkspace refuses an arbitrary non-empty directory", async (context) => {
  const workspace = await fs.mkdtemp(path.join(os.tmpdir(), "consulting-slide-unowned-"));
  context.after(() => fs.rm(workspace, { recursive: true, force: true }));
  await fs.writeFile(path.join(workspace, "user-file.txt"), "keep", "utf8");
  await assert.rejects(
    setupWorkspace(workspace),
    (error) => error.code === "WORKSPACE_NOT_OWNED",
  );
  assert.equal(await fs.readFile(path.join(workspace, "user-file.txt"), "utf8"), "keep");
});

test("public scan reports a personal path without exposing unrelated files", async (context) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "consulting-slide-scan-"));
  context.after(() => fs.rm(root, { recursive: true, force: true }));
  await fs.writeFile(path.join(root, "clean.md"), "public", "utf8");
  const privatePath = ["C:", "Users", "private-user", "secret"].join("\\");
  await fs.writeFile(path.join(root, "bad.md"), privatePath, "utf8");
  const report = await scanPublicTree(root);
  assert.equal(report.passed, false);
  assert.equal(report.findings[0].id, "personal-user-path");
  assert.equal(report.findings[0].file, "bad.md");
});

test("PowerPoint round trip saves and reopens an owned copy without overwriting the input", async () => {
  const script = await fs.readFile(new URL("./powerpoint-render.ps1", import.meta.url), "utf8");
  assert.match(script, /\$pres\.SaveCopyAs\(\$roundTripPath,\s*24\)/u);
  assert.match(script, /\$pp\.Presentations\.Open\(\$roundTripPath/u);
  assert.doesNotMatch(script, /\$pres\.SaveAs\(\$sourcePath/u);
});
