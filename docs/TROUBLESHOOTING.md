# Troubleshooting

## Artifact Tool is unavailable

Run `node scripts/doctor.mjs --json` and inspect the searched paths.

Set one of:

- `CODEX_ARTIFACT_TOOL`
- `ARTIFACT_TOOL_MODULE`
- `CODEX_NODE_MODULES`

In Codex Desktop, first obtain the bundled Node.js and Node modules paths with `load_workspace_dependencies` or the equivalent workspace dependency discovery capability. Use those returned paths for the current process and run the doctor again. Do not guess a user-specific cache path.

If no compatible module is available, use the Porting Track. Do not replace the editable PPTX with an image and call it equivalent.

## Noto Sans JP is unavailable

Install the font only after confirming the source and terms. Re-run the doctor command and PowerPoint smoke after installation.

## Output directory is rejected

Use a new empty directory or a workspace created by `scripts/setup.mjs`. The safety boundary intentionally rejects arbitrary non-empty folders.

## PowerPoint is installed but automation fails

PowerPoint may be installed while the current process lacks an interactive desktop/logon session. Run the round-trip from an unlocked, interactive Windows desktop.

Until it succeeds, report the result as `not performed` or `failed`, according to the observed state.

## Tests pass but the slide looks wrong

Inspect:

1. font installation and substitution
2. PowerPoint version and rendering
3. text-fit behavior
4. connector positions
5. custom renderer changes

Do not weaken QA thresholds to hide a visual defect.
