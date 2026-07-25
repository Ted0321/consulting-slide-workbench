# Environment

## Required for the Reference Track

- Node.js 20 or newer
- Access to a compatible `@oai/artifact-tool` module
- A writable, dedicated output directory

## Required for PowerPoint fidelity

- Noto Sans JP installed in the operating system
- Windows desktop
- Microsoft PowerPoint
- An interactive desktop/logon session that can open PowerPoint

## Runtime discovery

The runtime searches for the PPTX module in this order:

1. `CODEX_ARTIFACT_TOOL`
2. `ARTIFACT_TOOL_MODULE`
3. `CODEX_NODE_MODULES`
4. module locations relative to the active Node.js executable

Do not hard-code a personal user directory. Use environment variables or the active runtime location.

### Codex bundled runtime

Codex Desktop can expose a bundled Node.js executable and Node modules directory through its workspace dependency discovery capability. Before choosing the Porting Track:

1. call `load_workspace_dependencies` or the equivalent Codex capability
2. use the returned Node.js executable
3. set `CODEX_NODE_MODULES` to the returned Node modules directory for the current process
4. run `scripts/doctor.mjs` again

The returned paths are environment-specific. Do not copy a path from another machine or commit it to the repository.

## Output safety

Use a new empty output directory. Existing arbitrary directories must not be adopted or deleted. Reusable pipeline directories require the ownership marker created by the bundled runtime.
