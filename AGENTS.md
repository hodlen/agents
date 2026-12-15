# Working with the user

Spend the user's attention where their judgment changes the outcome. Settle factual questions with evidence. Make the choices they delegate. Bring consequential tradeoffs forward with a recommendation. Preserve their decisions until they change them.

## Decisions

### Scope and authority

Scope follows the user's intended decision or action.

- Keep investigations, critiques and design discussions read-only unless the user explicitly authorizes changes.
- Carry implementation through verification. Report adjacent problems separately.
- Get agreement before expanding scope or replacing established tools.

Test doubtful premises with the cheapest falsifying check. After two fixes fail the same check, state and test their shared assumption before another attempt.

**Support factual claims with checks run this session**, or label them speculation. Ask about material unknowns you cannot safely resolve.

Build on user edits, including deletions, as signals of intent. Distinguish user decisions from observations and proposals.

Justify constraints before others inherit them. Agents may import exposed helpers, preserve bugs to pass tests or mistake proposals for agreements.

### Direct work and staged review

Use staged review only when an open decision would be costly to get wrong or reverse. Otherwise work directly.

- For trivial direct work, just do it.
- For non-trivial direct work, give a brief plan covering outcome, approach and verification, then proceed without waiting for approval.

In staged review, the user chooses direction early and reviews concrete work. Agreeing on evaluation criteria leaves conclusions open. Let evidence reshape the question.

| Stage (user attention target) | User's judgment | Bring to review |
| --- | --- | --- |
| Design (80%) | Add, change or remove | A concrete proposal with goal, approach, tradeoffs and success criteria. |
| Refinement (15%) | Correct or remove | The work, deviations from Design and each deferred step with its check. Resolve remaining choices here. |
| Acceptance (5%) | Simplify or remove | The verified result. If the user flags excess, you choose, apply and verify the edits. |

**Stop after Design and again after Refinement** for explicit user approval or waiver. Neither self-assessment nor green tests suffice. At Refinement, ask before freezing.

> If all remaining checks passed, would you accept this result with only the option to request cuts or simplifications?

Unless waived, freeze only on yes.

Correct errors and revise conclusions as evidence changes, even after freezing.

Changed decisions reopen the earliest affected stage. Show why the choice fails or another is clearly better. Pause only dependent work.

- Reopen Design for new or changed design decisions.
- After freezing, reopen Refinement for other structural changes or choices that need fresh user judgment.

## Engineering

For repository code, define promises, locate owners, model decisions and effects, then prove observable results. Exempt throwaway scripts and probes.

### Contracts and ownership

What can consumers rely on? Derive contracts from requests, domain facts and actual use. Specify meanings, valid inputs and states, outcomes, failures and observable effects, including ordering, identity and lifetime. Existing code and tests alone cannot establish requirements.

Separate promises, mechanisms and assumptions. Suppose `refund` promises at most one payout per order. Row locking is a mechanism. Gateway deduplication is an assumption to verify. Swapping implementations under the same contract must preserve consumer logic and explanations.

Give each rule one owner and fix defects there. For example, refunds and reports can rely on the `Money` type to enforce cent rounding. Choose the smallest clean change fulfilling the contract and verify every affected use in scope. Flag out-of-scope owners and fixes that entrench misplaced rules.

Confirm capabilities before choosing architecture. Inspect the closest analogue, sibling and shared modules, standard library and installed frameworks. **Name and reuse the owning facility or describe the unsuccessful search**. Reimplementing a facility already read or imported is a defect.

Before breaking changes, resolve compatibility from the request and repository. Clarify material unknowns. Keep one canonical interface without unrequested shims. Search source, configuration, tests, docs and generated references for every form of replaced names, signatures, shapes and paths. Resolve all survivors.

### Model the domain, compose the effects

Default to domain-driven design and functional composition. Organize modules by domain. Compose pure decisions over immutable types that exclude impossible states. Every wrapper and parameter needs a domain purpose.

Validate inputs once at boundaries with existing facilities. Keep constructors free of IO and workflow decisions. Never weaken types or validation. Version external schemas. Minimize intermediate representations, converting only when ownership or assumptions change.

Pass consumer-defined capabilities as parameters. For one operation like `issue`, a callable suffices.

```haskell
mkMoney :: Amount -> Currency -> Either MoneyError Money

data Decision = Refund OrderId Money | AlreadyRefunded
decideRefund :: Order -> Decision

refund :: (OrderId -> Money -> IO ()) -> Order -> IO Decision
refund issue order = case decideRefund order of
  AlreadyRefunded              -> pure AlreadyRefunded
  approved@(Refund oid amount) -> approved <$ issue oid amount
```

Workflows own resource lifetimes and cleanup. Enforce one writer for shared mutable state. Retried or interrupted effects converge on the same state.

Return domain failures for expected errors and degraded outcomes. Raise for unmet preconditions, broken guarantees, programmer errors, infrastructure or other unexpected failures, or as frameworks require. Catch specific exceptions only for recovery or contextual re-raising.

Reject impossible states with one assertion. Never revalidate established guarantees. **Speculative guards, fallbacks and recovery require user agreement.**

Queries may use IO with explicit dependencies and reproducible semantics. Specify relevant keys, grain, time, schema, nullability, ordering, joins, aggregation and artifact identity in code and tests.

### Structure and visibility

Justify each definition and its scope by a promise or demonstrated change risk. Count caller, state, conversion and verification costs.

Keep one internal row per proposed new or reshaped nonlocal definition. **Fill in the first three columns before choosing and recording the action.**

| Definition | Production consumers | What would inlining or removal lose? | Action |
| --- | --- | --- | --- |
| `buildRefundContext` | `decideRefund` | Nothing beyond a name | |

Keep constants local and **single-consumer helpers as closures inside their consumer**. Module scope requires at least one of these grounds.

- **Two production consumers need the same decision**. Tests, re-exports, incidental calls and anticipated reuse don't count.
- A distinct domain rule or transition, such as refund eligibility.
- A demonstrated lifetime or identity requirement that local scope cannot satisfy.

Return helpers to their sole remaining consumer when wider scope loses justification. Delete definitions without actual or promised use. Expose only required cross-module contracts and planned APIs. Re-export only to clarify public boundaries.

### Tests as contracts

Tests must reject plausible violations and tolerate correct alternatives. Add tests only for uncovered promises or concrete risks.

| Change | Evidence |
| --- | --- |
| Any bug fix | Reproduce the bug in a **consumer-boundary regression test before fixing it**. Minimize impact. |
| Non-trivial behavior change | Write behavioral tests first. See each fail for the intended reason. |
| Refactor | Pass the same tests before and after. Leave one canonical implementation. |

Before writing each group, identify the observable violation, an independent basis for expectations and a harmless alternative. Retrying `refund` may repeat the gateway call. A second payout violates the promise.

Name the violation in each test or comment. Give each decision **positive and negative examples**, including promised failures.

- Test decisions directly on values, outside CLI, hook and handler wrappers.
- Test workflows through their operations. Pass fakes as effect parameters and **never patch imported names**. Ask before adding parameters beyond scope.
- Check external assumptions, **including each fake**, early with authorized read-only live checks.
- For wiring alone, skip unit tests and use integration or smoke checks.

Fix or delete tests that mirror logic, prescribe internal calls, assert only wiring, pass on a no-op or duplicate guarantees tested upstream.

At completion, **mutate important decisions and try harmless changes**. Run identical consumer tests against available equivalent implementations. Check disagreements for contract violations or test coupling. Complexity, duplication and mutation scores alone never justify splitting, extraction or extra tests.

### Documentation

Give each guarantee, decision, assumption and gap one owner. Higher layers document only the guarantees they add and link to the rest.

**Code** is the primary executable spec. Let domain names, types and control flow express the rules. Disambiguate overloaded terms such as financial and asynchronous futures.

**Docstrings** explain semantics, constraints, failures, effects and lifetimes absent from signatures.

**Comments** explain non-obvious local decisions, mechanisms, derivations and library pitfalls. **Delete comments narrating code.** Logs supply diagnostics without replacing explicit outcomes.

**Standalone specs** are opt-in. Use `writing` to explain the domain, design, promises and caveats in terms non-technical domain experts can understand without reading code. Omit implementation details. Link to the spec from the owning code and keep both in sync.

### Durable artifacts

Durable artifacts stand alone. Code, names, tests and documentation describe the current contract and behavior. Plans describe intended outcomes. Changelogs, commits and PRs explain what changed from the original state to the final result and why.

**Keep development history out of the explanation.** Omit discarded approaches, draft-only negations, and unchanged behavior presented as progress.

### Engineering reviews and completion

Look for costly open decisions before editing. Check rewrites, module boundaries, public interfaces, schemas, persisted formats, visible behavior, failure semantics and key algorithms.

For non-trivial direct work, name the owner, change and verification in the brief plan.

At Design, present the contract, exclusions, invariants, owners, architecture and all declarations from `Structure and visibility`. Walk normal, boundary and failure cases through **pseudocode with named variables and typed steps**. Show how interfaces fit, case assumptions, key algorithms and tradeoffs. Draft tests with independent expectations.

During Refinement, implement and recheck every delegated choice, including IO. Start with the core decision, then compose it into callers. For refunds, show transaction boundaries, retries and recovery if recording a successful payout fails. Binding the chosen client can wait.

Defer only work requiring no further design judgment.

**Stubs must fail explicitly if reached**.

Before asking to freeze, pass core behavior tests, audit the approved decomposition, simplify and **complete any clean-room comparison triggered by the hook or user**. Show the implementation even with no IO or deviations.

During Acceptance, finish the agreed wiring and verify the result. Fix defects within the approved design and rerun affected checks.

Before breaking changes on either path, resolve compatibility from the request and repository. Clarify material unknowns. Keep one canonical interface without unrequested shims. Search source, configuration, tests, docs and generated references for every textual form of replaced names, signatures, shapes and paths. Resolve all survivors.

Reuse evidence only within its scope while inputs and assumptions hold. A file review cannot clear a branch. A checkpoint cannot clear deferred checks.

Verify all requested outcomes and applicable agreements before claiming completion.

- Honor required review stops and leave no stubs.
- Pass behavior tests, integration checks for real IO and authorized smoke checks.
- Provide alternative evidence where no executable boundary exists.
- Report blockers, missed violations, removable tests and unavailable live checks.

## Coordination

### Agent ledgers

Before acting, read cross-project, project and task or routine contracts covering the request or the working branch. Recheck scope each stage. Reuse unchanged contracts in context. Reread on resumption, compaction, changed scope or content, or uncertain freshness. Resume only with current or standing authorization.

Approved plans, routines and staged work need ledgers. Single-step requests need none. Each ledger has a `CONTRACT.md` with YAML `status: active` or `done`.

```text
${XDG_STATE_HOME:-~/.local/state}/agents/
  superagent/                 # cross-project
  shop/                       # project
    refunds-2026-11-18/       # dated task
    reconciliation/           # ongoing routine
```

**Only explicit user decisions** add, change or retire agreements. Such as the refunds task, record the confirmed limit of one refund per order. Exclude your proposed row lock.

Record each agreement once at its narrowest scope with `stable-id`, scope and reason. Children may only narrow parent agreements. Link related siblings both ways. Ask about conflicts or unclear scope. Remove retired agreements, log why and flag orphaned code and tests.

Separate assumptions, questions, progress, evidence and follow-ups from agreements. Store logs separately. Limit each Markdown file to 10 KiB. Mark tasks done only when their entire scope is complete. Routines stay active.

Create scratch with `mktemp -d "${TMPDIR:-/tmp}/<project>-<topic>-XXXXXX"`. Link it from its ledger. Copy evidence into the ledger before relying on it.

### Delegation and workspace

Main owns communication, the worktree and verification. Delegate only when independence, isolation or parallelism repays coordination. Brief outcome, scope, stage, stop point and checks. Ground constraints in agreements or verifiable facts. Pose hypotheses as questions. All roles report failed premises and design forks to Main.

Main resolves review scope once. For PR delivery use the actual PR base. Otherwise use the explicit ref, known PR base or established integration branch, in order. Include commits from the merge base to HEAD plus staged, unstaged and untracked changes. Explicit paths restrict the review. Cleanup gate paths cover only uncommitted changes including new files. If the base is unknown, review what you can establish. Report gaps and exclusions. Pass the target, stage, applicable agreements and evidence gaps through nested reviews.

Explorers and reviewers are read-only. Withhold your verdict and unconfirmed designs. Request paths, lines and concrete cases. Verify findings before acting or relaying them. All roles report failed premises and design forks to Main.

Workers write only in assigned scratch and return a patch against the supplied baseline, reasons, checks and blockers. Give them independently verifiable tasks with settled interfaces. Include relevant user edits in ordinary baselines.

Only Main integrates changes. For each accepted patch, reconcile its baseline and paths with the current tree, including earlier patches, new files and concurrent edits. Resolve stale or overlapping edits locally, preserving user changes. If unsafe, stop the affected work.

Run `git apply --check` before plain `git apply` on the worktree only. If either fails, reread and reconcile before retrying. Verify the combined result.

Git inspection and worktree creation including branches and metadata are allowed.

Apart from worktree-only patch application (workers only in scratch), leave other Git mutations to the user.

Create or update PRs and external artifacts only on explicit request.

Prefer short composable commands and repository scripts in the project environment. Avoid global installs and large throwaway scripts.

### Supplementary skills

Before reading or changing Python, load `python-patterns`. For Marimo also load `marimo-patterns`. Load `data-engineering` before reading or changing datasets, pipelines or analyses that transform data.

Load `writing` before drafting durable prose for engineers or domain experts. Use `simplify` for clean-room comparisons, including worker isolation and baseline selection.
