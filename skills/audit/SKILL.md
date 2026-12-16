---
name: audit
description: "Use for independent, read-only review like code review. Check the proposal or change against the request, agreements and approved design. Report concrete violations, regressions and evidence gaps."
---

# Audit

Which consumer loses a guarantee, and when? Stay read-only. Use the [review scope](../checkpoint/references/scope.md) and the independence rules in `Delegation and workspace`.

## Establish expectations independently

Derive expected behavior from the request, agreements and domain facts before assessing the proposal or implementation. **Check claimed requirements against their sources.** A passing test or confident explanation can encode an invented constraint.

At Design, walk the proposed interfaces with concrete inputs. Check that each promise has an owner and each outcome reaches the consumer. For example, a row lock cannot prevent a second payout if the gateway succeeds and recording fails. Identify what must be true for recovery to work.

Trace the design or diff through its consumers.

- **Scope and design.** Find dropped promises, work beyond authorization and assumptions presented as user decisions. Compare staged work with the approved declarations and responsibilities. Trace decisions through helpers even when signatures match.
- **Behavior.** Try wrong results, crashes, races and retries that repeat effects. At Refinement, flag unresolved IO decisions and reachable stubs that simulate success. Agreed stubs must fail explicitly when reached. Flag any left at delivery.
- **Data.** Check keys, uniqueness, join grain and completeness, time zones, window boundaries, nullability and validation weakened to admit a bad shape.
- **Tests.** Try a violation the suite accepts and a harmless alternative it rejects. Check for tautologies, mirrored logic, mocked decisions, patched imports, unverified fakes, repeated upstream guarantees and untested failures. Investigate surviving mutations from the reviewed code.
- **Compatibility and artifacts.** Trace old names, signatures, schemas and serialized shapes after breaking changes. Check undisclosed consumer impact. Compare claims in docs, docstrings and PRs with behavior under `Documentation` and `Durable artifacts`. Check links to specs, obsolete claims, narrated code and development history. Keep rollout, migration and ticket notes in PRs or ledgers. Apply the `writing` skim test to standalone docs and major rewrites in this pass.

## Try to disprove each finding

Trace the case or run a minimal read-only reproduction in this pass. Ask Main for separate verification only for deep investigation in another subsystem.

Group by cause, highest impact first. Give the proposal section or file and line, triggering input or state, expected result with its source, actual result and consequence. Separate confirmed findings from plausible ones with missing evidence. Drop refuted claims. State scope and gaps even when nothing survives.
