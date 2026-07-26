# Codex Skill packaging

## Purpose

The repository root remains the public implementation workbench. It is not installed directly as a Skill. A minimal `consulting-slide-pro` Skill is generated from the public core with `skill-package-map.json`.

This keeps one implementation source while excluding repository documentation, Starter Goldens, maintenance tests, and generated workspaces from the installed Skill.

## File mapping

| Public-core source | Skill target | Included |
|---|---|---|
| `distribution/consulting-slide-pro/SKILL.md` | `SKILL.md` | Yes |
| `distribution/consulting-slide-pro/agents/` | `agents/` | Yes |
| `references/` | `references/` | Yes |
| `scripts/` | `scripts/` | Runtime scripts only |
| `examples/` | `examples/` | Synthetic examples only |
| `LICENSE`, `NOTICE` | Skill root | Yes |
| `benchmarks/starter-goldens/` | — | No; optional external QA pack |
| `docs/`, `README.md`, `IMPLEMENTATION_PROMPT.md` | — | No; repository documentation |
| `local-workspace/`, `dist/`, `outputs/` | — | No; generated artifacts |
| `*.test.mjs`, `scripts/qa/tests/` | — | No; repository verification |
| `public-package-manifest.json` | — | No; repository integrity metadata |

The machine-readable source of this table is `skill-package-map.json`.

## Generate the package

Directory only:

```text
node scripts/build-skill-package.mjs --version 0.1.0-beta --outdir <new-output-directory>
```

Release directory plus ZIP and SHA-256:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\build-skill-release.ps1 -Version 0.1.0-beta
```

The output directory must not already exist. The builder never adopts or deletes an arbitrary existing directory.

## Output

```text
consulting-slide-pro-v0.1.0-beta/
├─ consulting-slide-pro/
│  ├─ SKILL.md
│  ├─ agents/
│  ├─ scripts/
│  ├─ references/
│  ├─ examples/
│  ├─ LICENSE
│  ├─ NOTICE
│  ├─ package-manifest.json
│  └─ release-lock.json
├─ consulting-slide-pro-v0.1.0-beta.zip
├─ consulting-slide-pro-v0.1.0-beta.zip.sha256
└─ release-manifest.json
```

## Install

1. Verify the ZIP SHA-256.
2. Extract the archive.
3. Place the `consulting-slide-pro` folder under the Codex Skills directory.
4. Run `quick_validate.py` against the installed folder.
5. Start with `scripts/doctor.mjs`, then generate a synthetic smoke slide.

Do not install the repository root as a Skill.

## Release gates

Before publishing a beta asset:

1. Run `node --test`.
2. Run `node examples/create-synthetic-blueprints.mjs`.
3. Generate a fresh Skill package.
4. Run `quick_validate.py` against the generated Skill.
5. Run `node scripts/public-scan.mjs <generated-skill>`.
6. Run the generated package tests or representative smoke.
7. Verify `release-lock.json`.
8. Record PowerPoint round-trip as `passed`, `failed`, or `not performed`.

Starter Golden assets remain outside the Skill and must not influence generation.
