import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SELF = path.resolve(fileURLToPath(import.meta.url));
const SKIP_DIRECTORIES = new Set([
  ".git",
  "dist",
  "local-workspace",
  "node_modules",
  "outputs",
]);
const TEXT_EXTENSIONS = new Set([
  ".csv",
  ".gitignore",
  ".js",
  ".json",
  ".md",
  ".mjs",
  ".ps1",
  ".txt",
  ".yaml",
  ".yml",
]);
const TEXT_FILENAMES = new Set(["NOTICE"]);

const CHECKS = [
  {
    id: "personal-user-path",
    pattern: /[A-Za-z]:[\\/]+Users[\\/]+[^\\/\s"'`]+/giu,
  },
  {
    id: "private-runtime-path",
    pattern: /(?:(?:^|[\\/])(?:OneDrive|AppData)(?:[\\/]|$)|\.cache[\\/]codex)/giu,
  },
  {
    id: "internal-work-path",
    pattern: /(?:^|[("'`\s])(?:work|archive)[\\/]/gimu,
  },
  {
    id: "real-company-sample",
    pattern: /(?:Toyota|トヨタ|Ajinomoto|味の素)/giu,
  },
  {
    id: "email-address",
    pattern: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/giu,
  },
  {
    id: "credential-assignment",
    pattern: /\b(?:api[_-]?key|access[_-]?token|client[_-]?secret)\b\s*[:=]\s*["'][^"']{8,}["']/giu,
  },
];

async function collectFiles(root) {
  const files = [];
  async function visit(current) {
    for (const entry of await fs.readdir(current, { withFileTypes: true })) {
      if (entry.isSymbolicLink()) continue;
      const absolute = path.join(current, entry.name);
      if (entry.isDirectory()) {
        if (!SKIP_DIRECTORIES.has(entry.name)) await visit(absolute);
      } else if (entry.isFile()) {
        const extension = path.extname(entry.name).toLowerCase();
        if (TEXT_EXTENSIONS.has(extension) || TEXT_FILENAMES.has(entry.name)) files.push(absolute);
      }
    }
  }
  await visit(root);
  return files;
}

export async function scanPublicTree(rootPath) {
  const root = path.resolve(rootPath);
  const findings = [];
  for (const file of await collectFiles(root)) {
    if (path.resolve(file) === SELF) continue;
    const content = await fs.readFile(file, "utf8");
    for (const check of CHECKS) {
      check.pattern.lastIndex = 0;
      for (const match of content.matchAll(check.pattern)) {
        const before = content.slice(0, match.index);
        const line = before.split(/\r?\n/u).length;
        findings.push({
          id: check.id,
          file: path.relative(root, file).replaceAll("\\", "/"),
          line,
          match: match[0],
        });
      }
    }
  }
  return {
    schema: "consulting-slide-workbench-public-scan/v1",
    root,
    filesScanned: (await collectFiles(root)).length,
    findings,
    passed: findings.length === 0,
  };
}

async function main() {
  const root = path.resolve(process.argv[2] || ".");
  const report = await scanPublicTree(root);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 2;
}

if (path.resolve(process.argv[1] || "") === SELF) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
