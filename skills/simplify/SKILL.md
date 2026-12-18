---
name: simplify
description: "Use for code simplification and refactoring reviews. Challenge the need for definitions, tests and abstractions, flag dead, bloat or duplicated code, compare a requested clean-room implementation or apply authorized simplifications."
---

# Simplify

**Which promise would be harder to keep without this structure?** Apply `Contracts and ownership` and `Structure and visibility` across the production path. Report suspected defects separately.

## Compare with a direct solution

Use the [review scope](../checkpoint/references/scope.md) and the independence rules in `Delegation and workspace`. At Design, compare proposed boundaries with inlining and reuse. Challenge any abstraction that would survive only because the proposed design already assumes it. Use the proposal and its consumers even when there is no diff.

For implementation review, Main prepares current reports for supported code. Use the selected review range. Keep dryer tree-wide to find matches outside the target.

```sh
crapper --changed-since <ref> --coverage-command '<project coverage command>'
dryer
```

Use `--no-coverage` to omit coverage explicitly. If all functions show zero coverage, check where the command writes and where crapper reads. Report missing tools or evidence. Run `crapper` and `dryer` once per review pass. Refresh only invalidated reports. CRAP above 10 warrants checking for mixed decisions or untested promises. Case dispatch can be justified. Check dryer pairs involving the target for a shared decision.

## Review the cost of each decision

- **Ownership.** Trace special cases to the invariant's owner. Would replacing an outer implementation invalidate inner logic or explanations?
- **Reuse.** Find adjacent and shared facilities that already provide the guarantee. Identify exactly which behavior to reuse.
- **Structure.** Look for duplicate state, unnecessary conversions, nesting, dead code and excess visibility. The reviewer independently rebuilds the first three columns in `Structure and visibility` from the proposal or code and its consumers. Keep the table internal. Main checks objections against its own audit and resolves disagreements against the contract.

  Narrow, inline, reuse or delete unjustified definitions within scope. Reopen Design when required. Privacy or easier tests alone cannot justify a boundary. Keep local steps that improve readability.
- **Tests.** When mocks and fixtures dominate, try the same violation at the operation boundary. Test refund eligibility on values. Reserve `CliRunner` for CLI promises such as exit codes. Moving setup into a fixture alone saves no work.
- **Efficiency.** Check repeated computation and IO, independent work serialized on critical paths, blocking startup and unnecessary retention. Optimize demonstrated bottlenecks.

## Compare a requested clean-room implementation

On explicit request, Main starts one worker in a fresh context with shared facilities but no candidate. Inspect the baseline before exporting it with `git archive <base> | tar -x -C <scratch>`. If HEAD already contains the implementation, choose an uncontaminated baseline. If no isolated worker or clean baseline is available, report the missing comparison. Self-review cannot supply it.

Give only the agreed behavior, approved design, consumer boundary, verified constraints, stage and checks. Withhold the candidate, diff, your verdict and unconfirmed test assumptions. For comparable production code, convert 25-50% of the candidate's lines into an absolute target. Share only the absolute target, without the original size. Reject savings from shifted work, lost behavior or weaker verification.

Main runs the existing consumer tests and review cases against both implementations. Resolve disagreements and compare total cost before adopting a simplification.

## Apply only justified simplifications

Locate each finding in the proposal or code. Give the concrete cost. Deduplicate by mechanism. Main evaluates simpler alternatives and resolves uncertain legacy guards or fallbacks with the user when the contract and production evidence leave behavior open. For an authorized edit, Main applies behavior-preserving fixes within the current stage and reports fixes, skips and out-of-scope owners briefly.
