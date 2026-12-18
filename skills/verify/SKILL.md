---
name: verify
description: "Use for test coverage gaps, mutation testing, integration tests and smoke tests. Check external capabilities and fakes before relying on them, establish core behavior and verify delivery."
---

# Verify

What evidence would change the decision? Main runs checks within the [review scope](../checkpoint/references/scope.md). Capture the inputs, result and coverage of each check. Name unmet assumptions and unavailable evidence.

## Verify at the first useful point

- **Design.** Check existing facilities, SDK and data contracts before relying on them. Use authorized read-only live checks for external assumptions, including each fake. Try the cheapest falsifying case. Two simulated payouts after a failed write expose a dependency on gateway deduplication. A fake that deduplicates cannot prove the gateway does. Report unavailable checks and the affected design choices.
- **Refinement.** Pass core behavior tests at the consumer boundary. Reserve mutation testing for delivery. Skip mutation runs during intermediate edits and clean-room trials.
- **Delivery, including direct work.** Run mutation and harmless-change checks on the converged diff. Repeat only invalidated checks. Run behavior tests, integration checks for real IO and authorized smoke checks. Provide alternative evidence where no executable boundary exists.

Apply the equivalent-implementation check in `Tests as contracts` as soon as both implementations are available.

## Check whether the tests discriminate

Use the project's coverage and test commands. For supported code run from the target worktree root with the selected review range.

```sh
mutator --changed-since <ref> --coverage-command '<project coverage command>' --test-command '<project test command>'
```

Use `--no-coverage` to skip coverage filtering. Add `--mutate-all` when changes to tests or their inputs invalidate cached kills. Exit 2 means the baseline failed. Exit 3 means a mutant survived. Report uncovered changed sites. Judge each survivor against the contract.

- A missed promise needs a regression test or an explicit blocker.
- Explain equivalent or unpromised mutants in existing task evidence.
- Remove unreachable code when edits are authorized and in scope.

Keep mutation history in the worktree's `.metrics/mutate/`. Reverse manual mutations by inverse edit. Inspect the tree after tests and report unexpected changes. Report missed violations, removable tests and unavailable live checks separately.
