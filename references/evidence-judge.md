# Independent Evidence Judge

## Purpose

Use a second model with no access to layout scores, Golden Masters, selected candidates, or prior discussion. It evaluates only whether slide claims are supported by the supplied source.

## Flow

1. Prepare a blind packet:

```powershell
node .\library\skills\consulting-slide-pro\scripts\prepare-evidence-judge.mjs `
  --candidates <candidate-set.json> `
  --outdir <evidence-directory>
```

2. Give `evidence-judge-prompt.md` and `evidence-judge-packet.json` to an independent model.
3. Save its JSON response as `evidence-judge-verdicts.json`.
4. Validate the verdict:

```powershell
node .\library\skills\consulting-slide-pro\scripts\validate-evidence-verdict.mjs `
  --packet <evidence-directory>\evidence-judge-packet.json `
  --verdicts <evidence-directory>\evidence-judge-verdicts.json
```

5. Require the verdict during generation:

```powershell
node .\library\skills\consulting-slide-pro\scripts\run-adaptive-pipeline.mjs `
  --candidates <candidate-set.json> `
  --outdir <output-directory> `
  --evidence-packet <evidence-directory>\evidence-judge-packet.json `
  --evidence-map <evidence-directory>\evidence-judge-map.json `
  --evidence-verdicts <evidence-directory>\evidence-judge-verdicts.json `
  --require-evidence-judge
```

## Gate

- Every critical and major claim must be evaluated.
- A supported claim requires a source quote.
- Any unsupported or not-verifiable critical claim disqualifies the candidate.
- The average of source fidelity, inference discipline, and caveat integrity must be at least 85.
- With Evidence Judge active, selection weights are semantic 45%, artifact 30%, and independent evidence 25%.
- Keep the blind map away from the judge. It exists only to reconnect verdicts to candidate IDs after judgment.

## Boundary

The package prepares, blinds, validates, and enforces the judgment. Calling a paid external model is intentionally provider-neutral and is not performed automatically without an explicitly configured provider and user authorization.
