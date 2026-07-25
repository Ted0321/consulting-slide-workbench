# Compatibility

## Portable contract

Prompt A v3.3 and the JSON Schema contracts can be used by any agent capable of reading Markdown and JSON.

## Reference Track

The bundled JavaScript implementation uses `@oai/artifact-tool` to create native editable PowerPoint objects. Use this track when `node scripts/doctor.mjs` reports that the module is available.

The repository does not distribute the module itself.

In Codex Desktop, use workspace dependency discovery to obtain the bundled Node.js executable and Node modules directory, set `CODEX_NODE_MODULES` for the current process, and re-run the doctor before concluding that a port is required.

## Porting Track

When the reference runtime is unavailable, preserve the public contract and replace only the renderer boundary.

The adapter must preserve:

- 16:9 canvas
- Noto Sans JP
- native editable text and simple graphics
- semantic component roles
- fixed header, lead, body, and footer frames
- design tokens
- text-fit behavior
- geometry and structure-density thresholds
- no full-slide raster fallback

Passing Schema validation alone is not enough. Re-run native-shape inspection, rendered QA, and PowerPoint round-trip where available.

## PowerPoint

PowerPoint round-trip is authoritative only when the PPTX was opened and rendered by desktop PowerPoint. Installation detection does not prove that the current desktop session can automate PowerPoint.

If the round-trip was not performed, report `not performed`.

## Support matrix

| Environment | Prompt and Schema | Reference renderer | PowerPoint round-trip |
|---|---:|---:|---:|
| Codex with compatible bundled runtime | yes | expected | Windows desktop only |
| Other agent with explicit compatible module path | yes | possible | Windows desktop only |
| Other agent without compatible module | yes | port required | depends on local environment |
| Non-Windows | yes | possible | not available |
