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

