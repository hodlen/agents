---
name: checkpoint
description: "Run before presenting an engineering Design (even without a diff), requesting a Refinement freeze or delivering staged or non-trivial direct code changes. Also run on a checkpoint reminder or explicit request."
---

# Checkpoint

Main prepares the next user decision. Set the [review scope](references/scope.md) once for all checks. A mid-work checkpoint grants no approval.

At each stage, lead with the cases that could change the pending decision. Show the result or the proposed expectation beside that decision. For blocked checks, give the assumption, its effect on the recommendation and the earliest check that can settle it.

## Design

Could another agent implement the proposal without deciding its architecture or promises? Surface remaining choices with a recommendation.

- Show the contract, exclusions, invariants, owners and architecture. Justify abstractions against existing facilities and a direct implementation.
- **List every proposed top-level symbol per affected module, including private helpers.** Give signatures, responsibilities, consumers and dependency direction for types, errors, functions and shared constants.
- Walk normal, boundary and failure cases through **pseudocode with named variables and typed steps**. Show how interfaces fit. Explain the key algorithms, tradeoffs and assumptions. Say how unverified dependencies affect the recommendation.
- Draft the test cases with independent grounds for each expectation.

## Refinement

Compare additions, removals, signatures, responsibilities and dependencies against Design. Undo deviations or reopen Design.

Resolve every choice, including IO, and recheck delegated decisions. For `refund`, show transaction boundaries, retries and recovery if recording a successful payout fails. Defer only mechanical work such as binding the chosen client.

**Pass core behavior tests, simplify and finish any requested clean-room comparison before asking to freeze.** Report a missing comparison as a blocker. Show the concrete implementation even without IO or deviations. Pair each deferred step with its check.

## Acceptance and direct delivery

Finish the agreed wiring, fix defects within the approved design and leave no stubs. Verify each requested outcome and applicable agreement. Earlier checks cannot clear deferred work.

## Run only the missing checks

Reuse evidence only while scope, inputs and assumptions hold. A file review cannot clear a branch. Resetting a reminder supplies no evidence.

1. Use `verify` for evidence gaps at the current stage. Start any requested clean-room comparison in `simplify` alongside review.
2. Review the full current scope, including interactions between increments. Resume the reviewer with current reports for outstanding `audit` and `simplify` questions. If review was missed or a fresh review is required, start with the problem under `Delegation and workspace`. Skip repeat review when only tool checks remain.
3. Resolve findings within scope. Remove unrelated agent edits, incidental churn and redundant tests. Check deletions by search. Recheck affected evidence on the combined result. Reopen the earliest affected stage for changed decisions. A read-only request ends with findings.

Present the result, the choices needing judgment and your recommendation. Separate blockers, verification gaps and follow-ups. Observe the approval stops in `Direct work and staged review`.
