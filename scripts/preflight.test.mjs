import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  checkArtifactTool,
  checkNodeRuntime,
  checkNotoSansJp,
  checkPowerPoint,
  runPreflight,
} from "./preflight.mjs";

test("Node runtime check enforces the documented minimum", () => {
  assert.equal(checkNodeRuntime({ version: "20.0.0", execPath: process.execPath }).passed, true);
  const legacy = checkNodeRuntime({ version: "18.20.0", execPath: process.execPath });
  assert.equal(legacy.passed, false);
  assert.match(legacy.reason, /Node\.js 20/u);
});

test("Artifact Tool check accepts an explicitly configured compatible module", async (context) => {
  const parent = await fs.mkdtemp(path.join(os.tmpdir(), "consulting-slide-artifact-check-"));
  context.after(() => fs.rm(parent, { recursive: true, force: true }));
  const modulePath = path.join(parent, "artifact_tool.mjs");
  await fs.writeFile(modulePath, "export class FileBlob {}\nexport class PresentationFile {}\n", "utf8");
  const result = await checkArtifactTool({
    env: { CODEX_ARTIFACT_TOOL: modulePath },
    execPath: path.join(parent, "node", "bin", "node"),
  });
  assert.equal(result.passed, true);
  assert.equal(result.path, modulePath);
});

test("Noto Sans JP check scans standard OS font directories", async (context) => {
  const parent = await fs.mkdtemp(path.join(os.tmpdir(), "consulting-slide-font-check-"));
  context.after(() => fs.rm(parent, { recursive: true, force: true }));
  const fontDir = path.join(parent, "Fonts");
  await fs.mkdir(fontDir);
  const fontPath = path.join(fontDir, "NotoSansJP-Regular.otf");
  await fs.writeFile(fontPath, "fixture", "utf8");
  const result = await checkNotoSansJp({
    platform: "win32",
    env: { SystemRoot: parent },
  });
  assert.equal(result.passed, true);
  assert.deepEqual(result.matches, [fontPath]);
});

test("PowerPoint check is explicitly optional outside Windows", async () => {
  const result = await checkPowerPoint({ platform: "linux", probe: true });
  assert.equal(result.passed, false);
  assert.equal(result.requirement, "optional");
  assert.equal(result.status, "not-supported");
});

test("preflight passes generation when required checks pass and optional checks are unavailable", async (context) => {
  const parent = await fs.mkdtemp(path.join(os.tmpdir(), "consulting-slide-preflight-pass-"));
  context.after(() => fs.rm(parent, { recursive: true, force: true }));
  const modulePath = path.join(parent, "artifact_tool.mjs");
  await fs.writeFile(modulePath, "export class FileBlob {}\nexport class PresentationFile {}\n", "utf8");
  const report = await runPreflight({
    outDir: path.join(parent, "new-output"),
    env: { CODEX_ARTIFACT_TOOL: modulePath },
    execPath: path.join(parent, "node", "bin", "node"),
    nodeVersion: "20.0.0",
    platform: "linux",
  });
  assert.equal(report.summary.passed, true);
  assert.equal(report.summary.generationReady, true);
  assert.equal(report.summary.powerPointVerificationReady, false);
  assert.equal(report.summary.errors, 0);
  assert.ok(report.summary.warnings >= 1);
});

test("preflight exposes a clear required error when Artifact Tool is unavailable", async (context) => {
  const parent = await fs.mkdtemp(path.join(os.tmpdir(), "consulting-slide-preflight-fail-"));
  context.after(() => fs.rm(parent, { recursive: true, force: true }));
  const report = await runPreflight({
    outDir: path.join(parent, "new-output"),
    env: { DISABLE_PORTABLE_ARTIFACT_TOOL: "1" },
    execPath: path.join(parent, "node", "bin", "node"),
    nodeVersion: "20.0.0",
    platform: "linux",
  });
  assert.equal(report.summary.passed, false);
  assert.equal(report.summary.generationReady, false);
  assert.equal(report.checks.artifactTool.code, "ARTIFACT_TOOL_UNAVAILABLE");
  assert.match(report.checks.artifactTool.reason, /CODEX_ARTIFACT_TOOL/u);
});

test("PowerPoint becomes a hard gate only when explicitly required", async (context) => {
  const parent = await fs.mkdtemp(path.join(os.tmpdir(), "consulting-slide-preflight-powerpoint-"));
  context.after(() => fs.rm(parent, { recursive: true, force: true }));
  const modulePath = path.join(parent, "artifact_tool.mjs");
  await fs.writeFile(modulePath, "export class FileBlob {}\nexport class PresentationFile {}\n", "utf8");
  const report = await runPreflight({
    outDir: path.join(parent, "new-output"),
    requirePowerPoint: true,
    env: { CODEX_ARTIFACT_TOOL: modulePath },
    execPath: path.join(parent, "node", "bin", "node"),
    nodeVersion: "20.0.0",
    platform: "linux",
  });
  assert.equal(report.summary.passed, false);
  assert.equal(report.summary.generationReady, true);
  assert.equal(report.checks.powerPoint.requirement, "required");
  assert.ok(report.errors.some((error) => error.id === "powerpoint-desktop"));
});
