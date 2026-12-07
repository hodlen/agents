---
name: simplify
description: "Improve changed code through reuse, simplification, efficiency, and ownership review, then apply behavior-preserving fixes."
---

# Simplify

Review quality; material defects belong to `/code-review`.

Target: the argument if given, else `git diff @{upstream}...HEAD` plus `git diff HEAD` to cover committed and uncommitted changes, falling back to `git diff main...HEAD`.

## Phase 1: Review (4 angles)

Before refactoring, separate agreed contracts from inherited implementation or test assumptions: flag guards, fallbacks, or legacy behaviors not backed by a contract or observed production case, and ask the user whether to keep, turn into a precondition, or remove them rather than preserving unverified behavior by default.

Run both tools from the worktree root, then give their reports to the reviewer.

```sh
crapper --changed-since <ref> --coverage-command '<project coverage command>'  # or --no-coverage
dryer                                                                          # whole tree, so unchanged code can match
```

- `<ref>` is the ref target, else `@{upstream}`, else `main`. Pass path targets as paths instead of `--changed-since`.
- If every function shows 0% coverage, fix the coverage command or record the gap; a zero exit does not prove coverage, and the command may have written where crapper does not read (`crapper --help`). A missing tool is a gap too.
- Reports in `.metrics/` describe the code they ran on. Rerun after edits, and keep in the ledger, if any, only what resumption or acceptance needs.
- CRAP above 10 asks whether a promised behavior lacks a test or one function mixes decisions; never split, extract, or add tests only to move the score. Case dispatch can stay, with its reason. Evaluate dryer pairs involving the target under Reuse and the extraction rule in `Locate the owner`.

Use one fresh reviewer for all four angles. Without agents, cover all four angles yourself. Split across agents only when the diff exceeds about 300 changed lines and spans independent modules. Give the reviewer the diff, authorized scope, explicit constraints, accepted decisions and their reasons, and ledger paths with applicable agreements (see `Agent ledgers`) if present. Check each finding before applying it. Review user edits, including deletions, as the current design. Each finding names the file, line, issue, concrete cost, and existing or simpler alternative.

### Reuse

Find reimplemented behavior in adjacent and shared modules; name the facility to reuse and separate its guarantees from unrelated architecture.

### Simplification

Find redundant state, duplicate logic, deep nesting, dead code, and unnecessarily broad visibility. Judge simplification by total production-path cost, including conversions, validation, and caller effort; preserve contracted capabilities. Leave already clear code alone; do not trade readability just to eliminate local helpers or intermediate steps.

**Audit changed symbols and boundaries.** When the diff adds or reshapes wrappers, types, interfaces, non-local helpers, cross-package edits, or test groups, Phase 1 includes a one-line-per-item table for changed items only:

| Symbol or edit | Keep, inline, reuse, or delete? | Why this separate symbol or edit is needed (not just its behavior) |
| --- | --- | --- |

Inline or delete anything that cannot justify its separate existence; keep a single-use helper only when it stays local and clarifies domain meaning.

**Build a clean-room implementation when the cleanup hook or user requests one.** With agents available, run one independent worker in parallel with Phase 1. Give it the agreed contract for the uncommitted work in scope, consumer boundary, authorized stage, stop condition, and access to committed shared facilities. Withhold the uncommitted implementation, diff, and unconfirmed assumptions so the clean-room alternative reflects the contract rather than inherited habits. Have it implement the simplest direct alternative in scratch holding an export of `HEAD` (`git archive HEAD | tar -x -C <scratch>`), so it sees committed facilities but not the uncommitted work. Compare both implementations and verify promised behavior before adopting any simplification.

### Efficiency

Find repeated computation or IO, sequential independent operations, blocking startup or hot-path work, and closures retaining unnecessary long-lived state. Optimize real bottlenecks; do not trade clarity for negligible speedups.

### Altitude

Find special cases whose invariant belongs in a shared mechanism; keep the fix at its owning boundary. When that mechanism lies outside authorized scope, report a follow-up instead of relocating. Check that replacing outer implementations under unchanged contracts leaves inner code and explanations valid; relocate violations.

## Phase 2: Apply the fixes

Deduplicate findings by mechanism and apply them directly; delegate to clean agents with non-overlapping scopes only when the diff exceeds about 300 changed lines and spans independent modules, then check the combined diff without reimplementing accepted fixes. Preserve intentional stubs and required review boundaries. Skip false positives and fixes that change behavior or exceed authorized scope; report skipped scope findings as follow-ups. Re-read before editing; review later user edits as new code. Report fixes and skips briefly.
