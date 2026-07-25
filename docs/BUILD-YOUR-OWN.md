# Build your own environment

## 1. Inspect

Read:

1. `README.md`
2. `references/public-interface-v1.json`
3. `references/system-architecture.md`
4. `references/output-contract.md`

Then run:

```text
node scripts/doctor.mjs
```

Do not install dependencies automatically. First decide whether the Reference Track is available.

If Codex reports that Artifact Tool is unavailable, do not select the Porting Track immediately. Ask Codex to load its bundled workspace dependencies (`load_workspace_dependencies` or the equivalent capability), use the returned Node.js executable, set `CODEX_NODE_MODULES` to the returned Node modules directory for the current process, and run the doctor again. Do not guess or hard-code a personal user path.

Use the Porting Track only when no compatible bundled or explicitly configured module is available.

## 2. Create a local workspace

Use a dedicated location:

```text
node scripts/setup.mjs --workspace ./local-workspace
```

The setup command refuses to adopt a non-empty arbitrary directory. It writes a local ownership marker and configuration file.

## 3. Run the synthetic smoke

```text
node scripts/smoke.mjs --workspace ./local-workspace
```

To request PowerPoint validation:

```text
node scripts/smoke.mjs --workspace ./local-workspace --powerpoint
```

## 4. Verify

Confirm:

- one editable PPTX exists
- native shape count is greater than zero
- raster count is zero for the synthetic sample
- QA errors are zero
- PowerPoint status is passed, failed, or not performed

## 5. Adapt

Environment-specific changes belong at the runtime and adapter boundaries. Do not change Prompt, Schema, design tokens, text-fit rules, or QA thresholds at the same time.
