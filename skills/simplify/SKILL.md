---
name: simplify
description: "Review ownership, reuse, complexity and efficiency. Compare independent alternatives when requested and apply behavior-preserving simplifications."
---

# Simplify

**Which promise would be harder to keep without this structure?** Apply `Contracts and ownership` and `Structure and visibility` across the production path. Report suspected defects separately.

## Prepare one independent review

Use Main's review scope. When called from `cleanup`, use its reviewer. Otherwise brief one fresh read-only reviewer on all angles with the diff, request, decisions and reasons, constraints, ledger paths, stage and reports. Without agents, review directly and disclose the loss of independence.

Main runs these from the worktree root for supported code. Use the merge base as `<ref>` or pass explicit paths instead of `--changed-since`. Check new files separately. Keep dryer tree-wide to find matches outside the target.

```sh
crapper --changed-since <ref> --coverage-command '<project coverage command>'
dryer
```

Use `--no-coverage` to omit coverage explicitly. If all functions show zero coverage, check where the command writes and where crapper reads. Report missing tools or evidence. Refresh affected reports in `.metrics/` after edits. CRAP above 10 warrants checking for mixed decisions or untested promises. Case dispatch can be justified. Check dryer pairs involving the target for a shared decision.

## Review the cost of each decision

- **Ownership.** Trace special cases to the invariant's owner. Would replacing an outer implementation invalidate inner logic or explanations?
- **Reuse.** Find adjacent and shared facilities that already provide the guarantee. Identify exactly which behavior to reuse.
- **Structure.** Look for duplicate state, unnecessary conversions, nesting, dead code and excess visibility. For each added or reshaped nonlocal definition, keep one short internal record.

  | Definition | Production consumers | What would inlining or removal lose? | Action |
  | --- | --- | --- | --- |
  | `_build_context` | `settle` | Nothing beyond a name | Inline |

  If separate existence lacks a reason, narrow, inline, reuse or delete within scope. Reopen Design when required. A private name or easier unit test alone earns no new boundary.
- **Efficiency.** Check repeated computation and IO, independent work serialized on critical paths, blocking startup and unnecessary retention. Optimize demonstrated bottlenecks.

## When the hook or user requests a clean-room implementation

Give one independent worker a fresh context and scratch containing shared facilities but no candidate. Start it alongside review. Inspect the baseline before exporting it with `git archive <base> | tar -x -C <scratch>`. If HEAD already contains the implementation, choose an uncontaminated baseline. If no isolated worker or clean baseline is available, report the missing comparison. Self-review cannot supply it.

Give only the agreed behavior, approved design, consumer boundary, verified constraints, stage and checks. Withhold the candidate, diff, your verdict and unconfirmed test assumptions. For a shorter alternative, you may translate 25-50% of comparable production lines into an absolute budget. Reject savings from shifted work, lost behavior or weaker verification.

Compare both against the same consumer promises and total cost.

## Apply only justified simplifications

For each finding give file, line, concrete cost and simpler alternative. Deduplicate by mechanism. Resolve uncertain legacy guards or fallbacks with the user when the contract and production evidence leave behavior open. Main applies only authorized, behavior-preserving fixes within the current stage. Report fixes, skips and out-of-scope owners briefly.
