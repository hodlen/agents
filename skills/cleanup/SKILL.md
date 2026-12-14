---
name: cleanup
description: "Combine contract, simplification and writing checks for a checkpoint or delivery. Accepts an explicit target."
---

# Cleanup

**Which checks are still missing?** Use Main's review scope. Check `Tests as contracts` and `Engineering reviews and completion` for the current stage. Include changes from earlier sessions. Reuse each valid result and cover only the gaps. Resetting a reminder supplies no evidence.

## Prepare the missing evidence

Prepare `simplify` reports for outstanding structural checks and start any triggered clean-room comparison. At a checkpoint, keep agreed stubs and skip mutation because stubs distort the result.

At delivery, Main runs outstanding mutation checks with project commands. Use the merge base as `<ref>` or substitute explicit paths for `--changed-since`.

```sh
mutator --changed-since <ref> --coverage-command '<project coverage command>' --test-command '<project test command>'
```

Substitute `--no-coverage` to run every selected mutation. Exit 2 means the baseline failed. Exit 3 means a mutant survived. Report uncovered changed sites as findings. For each gap or survivor check the contract.

- Test a missed promised behavior or report the verification blocker.
- Explain equivalent or unpromised mutants in existing task evidence.
- Remove unreachable code within scope.

Keep mutation history in the worktree's `.metrics/mutate/`. Inspect the tree after tests. Reverse manual mutations by inverse edit and report unexpected changes.

## Assign a reviewer only where review is missing

Main handles tool checks directly. For any remaining review, give one fresh read-only reviewer the verbatim request, diff, stage, constraints, agreements, ledger paths and reports. Cover all outstanding items in that pass.

- **Scope and tests.** Check user edits and applicable agreements for dropped promises, unresolved decisions or invented success. Apply the test admission rule to changed tests. Flag repeated upstream guarantees and verify fakes against real behavior.
- **Structure.** Apply the outstanding parts of `simplify`.
- **Documentation.** Compare changed artifacts with their owning contracts and implementation. Use the `writing` one-minute test for standalone docs and major rewrites. Check inline notes in the same pass.

Main verifies findings and fixes within the authorized stage. Remove unrelated agent edits, incidental churn and redundant tests. Verify deletions by search. Recheck concurrent changes and the combined result. Report coverage, gaps and follow-ups separately.
