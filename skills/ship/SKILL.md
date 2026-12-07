---
name: ship
description: "Create or continue a PR, run cleanup and code review, and resolve feedback and CI. Squash-merge only with approval for that PR."
---

# Ship

Authorizes creating the PR and working on follow-up fixes. Merging needs separate approval for this specific PR.

Apply `Durable artifacts` from the general instructions and recheck artifacts against the final diff before merge.

Keep Main as the single writer for fixes unless the diff exceeds about 300 changed lines across independent modules; give read-only reviewers or non-overlapping workers accepted decisions and their reasons, and verify findings independently.

Keep GitHub paragraphs on one line; hard-wrap only fenced blocks and tables.

1. **Preflight.** `git status`, `git log origin/main..HEAD`, `gh pr list --head <branch> --state all`. Disclose unverified remote-tracking ref freshness. Stop and ask on a pre-existing dirty worktree, the default branch, remote divergence, or a merged/closed PR for this branch; rebasing and force-pushing remain the user's decision. Once the pushed changes cover the agreed goal and scope (see `Agent ledgers`) well enough to write a stable PR description, open the PR so CI and remote feedback can run alongside local review and verification.

2. **PR.** `gh pr create`, or reuse the branch's existing **open** PR (`--state open`). Report the URL. Learn title conventions from recent commit subjects; keep the body concise and natural. Describe the final diff plus any one-off rollout, migration, or gating-ticket notes; support claims about jobs, consumers, or data with checks, reusing noted evidence whose assumptions still hold.

3. **Local review (parallel with step 4).**
   - If `/cleanup` already ran on this head with no subsequent edits, launch one fresh `/code-review` agent focused on correctness, compatibility, and contract defects. Otherwise launch at most two fresh read-only reviewers in parallel on the branch diff: one covering `/code-review` (defects, contracts, tests/mutator) and one covering `/simplify` plus `Durable artifacts` (running `writing` on changed standalone docs, and checking docstrings in the same pass). Main applies accepted fixes directly, verifies the combined diff, and rechecks artifacts after later artifact edits.
   - Treat review findings as reviewer comments: judge each against the request and repository (a wording finding gets a wording fix), and produce the concrete failing case before relaying one to the user; relay unverified only when verification needs data you cannot reach.
   - Sweep downstream only when the repository documents external consumers and the diff breaks a published package's public surface (removal, rename, incompatible signature, type, or schema, changed documented behavior); ask if eligibility is uncertain. Search broken symbols in non-archived consumer repos (`gh search code --owner <org> "<symbol>"`), report confirmed impact in the PR body, and flag coordination needs without editing consumer repos.

4. **Checks and feedback.** Snapshot `gh pr checks` and `gh pr view --comments` when `/ship` starts and whenever the user reports a push (pushes are the user's). Where the host supports background commands with completion notification, watch in the background. Fix feedback within accepted contracts; resolve changes to agreed outcomes or scope with the user. Recheck decisions affected by later fixes under `Tests as contracts`. Explain declined feedback on the PR.

5. **Merge (approval required).** Require the completion stage: required review boundaries satisfied, stubs implemented, applicable obligations for this PR satisfied against reconciled ledger agreements or the request where none applies, and verification run or limitations reported. Never merge, or arm `--auto`, while fixes sit uncommitted or unpushed or a verified reviewer finding is open; surface them instead. Choose the repository default, PR body, or a concise summary for readable commit history. Simplify Markdown as needed; avoid copying full artifact and keep useful artifact references. Never add or carry model attribution into PR or commit messages, including `Co-authored-by` trailers. Show any override with the approval request: merge now, stage `--auto`, or don't. Pass approved overrides via `--subject` and `--body-file`.

6. **Report.** URL, feedback addressed vs. declined, work left in the tree or unpushed, CI status, merge outcome, ledger follow-ups, open judgment calls. Record the PR outcome in applicable ledgers; mark a task ledger `status: done` only when its whole scope is complete.
