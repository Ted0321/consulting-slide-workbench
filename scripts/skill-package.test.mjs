import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BUILDER = path.join(HERE, "build-skill-package.mjs");

function listFiles(directory) {
  const files = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...listFiles(absolute));
    else if (entry.isFile()) files.push(absolute);
  }
  return files;
}

function sha256(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

test("builds a minimal public Skill from the workbench without Golden assets", () => {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "consulting-slide-skill-"));
  const outdir = path.join(tempRoot, "release");
  try {
    const result = spawnSync(process.execPath, [
      BUILDER,
      "--version",
      "0.1.0-beta",
      "--outdir",
      outdir
    ], { encoding: "utf8" });
    assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);

    const skillRoot = path.join(outdir, "consulting-slide-pro");
    const files = listFiles(skillRoot).map((filePath) => (
      path.relative(skillRoot, filePath).replaceAll("\\", "/")
    ));

    assert.ok(files.includes("SKILL.md"));
    assert.ok(files.includes("agents/openai.yaml"));
    assert.ok(files.includes("scripts/doctor.mjs"));
    assert.ok(files.includes("scripts/setup.mjs"));
    assert.ok(files.includes("scripts/smoke.mjs"));
    assert.ok(files.includes("examples/synthetic-comparison.blueprint.json"));
    assert.ok(files.includes("package-manifest.json"));
    assert.ok(files.includes("release-lock.json"));

    assert.equal(files.some((file) => file.endsWith(".test.mjs")), false);
    assert.equal(files.some((file) => file.startsWith("benchmarks/")), false);
    assert.equal(files.some((file) => file.startsWith("docs/")), false);
    assert.equal(files.includes("README.md"), false);
    assert.equal(files.includes("scripts/public-scan.mjs"), false);
    assert.equal(files.includes("scripts/build-skill-package.mjs"), false);

    const lock = JSON.parse(fs.readFileSync(path.join(skillRoot, "release-lock.json"), "utf8"));
    for (const entry of lock.files) {
      const target = path.join(skillRoot, entry.path);
      assert.equal(fs.existsSync(target), true, entry.path);
      assert.equal(sha256(target), entry.sha256, entry.path);
      assert.equal(fs.statSync(target).size, entry.bytes, entry.path);
    }

    const second = spawnSync(process.execPath, [
      BUILDER,
      "--version",
      "0.1.0-beta",
      "--outdir",
      outdir
    ], { encoding: "utf8" });
    assert.notEqual(second.status, 0);
    assert.match(second.stderr, /already exists/u);
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});
