# Publication checklist

## Blocking

- [x] Select and add a repository license.
- [x] Replace the repository URL in `IMPLEMENTATION_PROMPT.md`.
- [x] Decide the public repository owner and repository name.
- [x] Confirm that third-party runtimes are referenced but not bundled.

## Required verification

- [ ] Generate the repository with `tools/export-workbench.mjs`.
- [ ] Run all portable Node.js tests.
- [ ] Run `node scripts/public-scan.mjs`.
- [ ] Run `node scripts/doctor.mjs` in the release environment.
- [ ] Generate at least one synthetic PPTX.
- [ ] Run geometry and package QA.
- [ ] Record PowerPoint round-trip as passed, failed, or not performed.
- [ ] Confirm that no Skill files, private benchmarks, private Golden Masters, or real-company data are present. Synthetic Starter Golden assets may exist only under `benchmarks/` as optional post-generation QA.

## Article integration

- [ ] Put the GitHub URL near the top of the article.
- [ ] Link directly to `IMPLEMENTATION_PROMPT.md` in the quick-start section.
- [ ] Explain Reference Track and Porting Track.
- [ ] Avoid promising identical output across every OS and PPTX runtime.
