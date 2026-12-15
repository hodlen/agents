---
name: ship
description: "Use on an explicit request to open or continue a PR, review it alongside CI and resolve feedback. Merge only with approval for that PR."
---

# Ship

An explicit user request to ship authorizes opening or continuing the PR and working on feedback. The user pushes. Merging requires separate approval for this PR.

## Open the PR once the pushed scope supports a stable description

Check `git status`, the intended base, `git log <base>..HEAD` and `gh pr list --head <branch> --state all`. Disclose uncertain remote ref freshness. Stop and ask about a pre-existing dirty tree, the default branch, remote divergence or a closed or merged PR on this branch. Leave rebases and force pushes to the user.

Reuse the open PR or run `gh pr create`. Report its URL. Follow recent title conventions. Describe the actual diff and include one-off rollout, migration and gating notes. Keep GitHub paragraphs on one line. Hard-wrap only fenced blocks and tables.

## Run local review alongside CI and feedback

**A PR always requires a fresh `audit` of the full diff.** Run it as part of one delivery `checkpoint` alongside CI. Include any outstanding simplification in that review and fill verification gaps in parallel.

If a published public contract breaks and the repository documents external consumers, search non-archived consumer repositories with `gh search code --owner <org> "<symbol>"`. Ask if eligibility is uncertain. Report confirmed impact and coordination in the PR. Leave consumer repositories untouched.

**Remote checks.** For an existing PR at entry, on creation and whenever the user reports a push, snapshot `gh pr checks` and `gh pr view --comments`. Watch in the background where completion notifications exist. Check feedback against the contract, fix within scope and explain declined feedback on the PR. Surface unavailable evidence and changed decisions.

## Merge only the reviewed result

Confirm delivery checks passed for the final diff. Obtain PR-specific approval. Never merge or arm `--auto` with uncommitted or unpushed fixes or open verified findings. Recheck the final diff, description and changed artifacts under `Documentation` and `Durable artifacts`.

Use the repository default, PR body or a concise summary for readable squash history. Preserve useful references, simplify Markdown and omit model attribution including `Co-authored-by`. Show title or body overrides when asking whether to merge now, arm auto-merge or leave open. Pass approved overrides via `--subject` and `--body-file`.

Report URL, feedback disposition, local or unpushed work, CI, merge outcome and open decisions. Record the outcome and follow-ups under `Agent ledgers`.
