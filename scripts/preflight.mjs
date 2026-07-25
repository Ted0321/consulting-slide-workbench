import fs from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  inspectOutputDirectory,
  parseArgs,
  resolveArtifactTool,
  writeJson,
} from "./lib/runtime.mjs";

const MINIMUM_NODE_MAJOR = 20;

function unique(values) {
  return [...new Set(values.filter(Boolean).map((value) => path.resolve(value)))];
}

function runProcess(command, args) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    const stdout = [];
    const stderr = [];
    child.stdout.on("data", (chunk) => stdout.push(chunk));
    child.stderr.on("data", (chunk) => stderr.push(chunk));
    child.on("error", (error) => resolve({ code: 1, stdout: "", stderr: error.message }));
    child.on("exit", (code) => resolve({
      code: code ?? 1,
      stdout: Buffer.concat(stdout).toString("utf8").trim(),
      stderr: Buffer.concat(stderr).toString("utf8").trim(),
    }));
  });
}

export function checkNodeRuntime({
  version = process.versions.node,
  execPath = process.execPath,
} = {}) {
  const major = Number(String(version).split(".")[0]);
  const passed = Number.isInteger(major) && major >= MINIMUM_NODE_MAJOR;
  return {
    id: "node",
    requirement: "required",
    passed,
    version,
    executable: path.resolve(execPath),
    minimum: `>=${MINIMUM_NODE_MAJOR}.0.0`,
    reason: passed ? null : `Node.js ${MINIMUM_NODE_MAJOR} or newer is required.`,
  };
}

export async function checkArtifactTool({
  env = process.env,
  execPath = process.execPath,
} = {}) {
  try {
    const resolved = await resolveArtifactTool({ env, execPath });
    const apiReady = Boolean(resolved.module?.FileBlob && resolved.module?.PresentationFile);
    return {
      id: "artifact-tool",
      requirement: "required",
      passed: apiReady,
      path: resolved.path,
      searched: resolved.candidates,
      reason: apiReady ? null : "The module loaded but FileBlob or PresentationFile is unavailable.",
    };
  } catch (error) {
    return {
      id: "artifact-tool",
      requirement: "required",
      passed: false,
      path: null,
      searched: error.candidates ?? [],
      attempts: error.attempts ?? [],
      code: error.code || "ARTIFACT_TOOL_UNAVAILABLE",
      reason: error.message,
    };
  }
}

function fontDirectories({ env = process.env, platform = process.platform } = {}) {
  if (platform === "win32") {
    return unique([
      env.SystemRoot ? path.join(env.SystemRoot, "Fonts") : null,
      env.WINDIR ? path.join(env.WINDIR, "Fonts") : null,
      env.LOCALAPPDATA ? path.join(env.LOCALAPPDATA, "Microsoft", "Windows", "Fonts") : null,
    ]);
  }
  if (platform === "darwin") {
    return unique([
      "/Library/Fonts",
      "/System/Library/Fonts",
      env.HOME ? path.join(env.HOME, "Library", "Fonts") : null,
    ]);
  }
  return unique([
    "/usr/share/fonts",
    "/usr/local/share/fonts",
    env.HOME ? path.join(env.HOME, ".fonts") : null,
    env.HOME ? path.join(env.HOME, ".local", "share", "fonts") : null,
  ]);
}

async function findFontFiles(directory, depth = 0) {
  if (depth > 4) return [];
  let entries;
  try {
    entries = await fs.readdir(directory, { withFileTypes: true });
  } catch {
    return [];
  }
  const matches = [];
  for (const entry of entries) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) matches.push(...await findFontFiles(absolute, depth + 1));
    else if (
      entry.isFile()
      && /\.(?:otf|ttc|ttf)$/iu.test(entry.name)
      && /noto[\s_-]*sans[\s_-]*(?:cjk[\s_-]*)?jp/iu.test(entry.name)
    ) {
      matches.push(absolute);
    }
  }
  return matches;
}

export async function checkNotoSansJp(options = {}) {
  const searched = fontDirectories(options);
  const matches = [];
  for (const directory of searched) matches.push(...await findFontFiles(directory));
  return {
    id: "noto-sans-jp",
    requirement: "required-for-powerpoint-fidelity",
    passed: matches.length > 0,
    searched,
    matches,
    reason: matches.length > 0
      ? null
      : "Noto Sans JP was not found in standard OS font directories. PPTX generation can continue, but PowerPoint fidelity is not verified.",
  };
}

export async function checkPowerPoint({
  platform = process.platform,
  probe = false,
} = {}) {
  if (platform !== "win32") {
    return {
      id: "powerpoint-desktop",
      requirement: "optional",
      passed: false,
      registered: false,
      probed: false,
      status: "not-supported",
      reason: "PowerPoint desktop round-trip is available only on Windows.",
    };
  }
  const registration = await runProcess("powershell.exe", [
    "-NoProfile",
    "-NonInteractive",
    "-Command",
    "$type=[type]::GetTypeFromProgID('PowerPoint.Application'); if ($null -eq $type) { exit 2 }; Write-Output $type.GUID",
  ]);
  if (registration.code !== 0) {
    return {
      id: "powerpoint-desktop",
      requirement: "optional",
      passed: false,
      registered: false,
      probed: false,
      status: "not-installed",
      reason: registration.stderr || "PowerPoint.Application is not registered.",
    };
  }
  if (!probe) {
    return {
      id: "powerpoint-desktop",
      requirement: "optional",
      passed: true,
      registered: true,
      probed: false,
      status: "registered-not-probed",
      reason: "PowerPoint is registered, but the desktop session was not probed.",
    };
  }
  const session = await runProcess("powershell.exe", [
    "-NoProfile",
    "-NonInteractive",
    "-Command",
    "$pp=$null; try { $pp=New-Object -ComObject PowerPoint.Application; Write-Output 'READY'; exit 0 } catch { [Console]::Error.WriteLine($_.Exception.Message); exit 3 } finally { if ($null -ne $pp) { try { $pp.Quit() } catch {}; [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($pp) } }",
  ]);
  return {
    id: "powerpoint-desktop",
    requirement: "optional",
    passed: session.code === 0,
    registered: true,
    probed: true,
    status: session.code === 0 ? "ready" : "desktop-session-unavailable",
    reason: session.code === 0
      ? null
      : `PowerPoint is installed, but the current Windows desktop/logon session cannot create PowerPoint.Application (probe exit ${session.code}).`,
  };
}

export async function runPreflight({
  outDir = null,
  requireFont = false,
  requirePowerPoint = false,
  probePowerPoint = false,
  env = process.env,
  execPath = process.execPath,
  nodeVersion = process.versions.node,
  platform = process.platform,
} = {}) {
  const node = checkNodeRuntime({ version: nodeVersion, execPath });
  const [artifactTool, font, powerPoint] = await Promise.all([
    checkArtifactTool({ env, execPath }),
    checkNotoSansJp({ env, platform }),
    checkPowerPoint({ platform, probe: probePowerPoint || requirePowerPoint }),
  ]);
  const output = outDir
    ? {
        id: "output-directory",
        requirement: "required",
        ...await inspectOutputDirectory(outDir),
        passed: undefined,
      }
    : {
        id: "output-directory",
        requirement: "required-when-supplied",
        ready: true,
        state: "not-checked",
        path: null,
        code: null,
        reason: null,
      };
  output.passed = output.ready;

  if (requireFont) font.requirement = "required";
  if (requirePowerPoint) powerPoint.requirement = "required";
  const checks = [node, artifactTool, output, font, powerPoint];
  const requiredChecks = checks.filter((check) => check.requirement === "required");
  const errors = requiredChecks
    .filter((check) => !check.passed)
    .map((check) => ({ id: check.id, reason: check.reason }));
  const warnings = checks
    .filter((check) => check.requirement !== "required" && !check.passed)
    .map((check) => ({ id: check.id, reason: check.reason }));
  if (powerPoint.status === "registered-not-probed") {
    warnings.push({ id: powerPoint.id, reason: powerPoint.reason });
  }
  return {
    schema: "consulting-slide-pro-preflight/v1",
    generatedAt: new Date().toISOString(),
    summary: {
      passed: errors.length === 0,
      generationReady: node.passed && artifactTool.passed && output.passed,
      powerPointVerificationReady: font.passed && powerPoint.status === "ready",
      errors: errors.length,
      warnings: warnings.length,
    },
    checks: {
      node,
      artifactTool,
      output,
      font,
      powerPoint,
    },
    errors,
    warnings,
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const report = await runPreflight({
    outDir: args.outdir ? path.resolve(String(args.outdir)) : null,
    requireFont: Boolean(args["require-font"]),
    requirePowerPoint: Boolean(args["require-powerpoint"]),
    probePowerPoint: Boolean(args["probe-powerpoint"]),
  });
  if (args.out) await writeJson(path.resolve(String(args.out)), report);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.summary.passed) process.exitCode = 2;
}

if (path.resolve(process.argv[1] || "") === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
