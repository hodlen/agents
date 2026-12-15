# Review scope

Main sets the target once and passes it through every check. Honor explicit limits. Include work from earlier sessions within the target.

- For Design, review the proposal and its consumers.
- For a single commit, compare its tree with its parent. Resolve ambiguous parents before choosing a baseline.
- For a PR, use the actual PR base. For other branch reviews, prefer an explicit ref, the known PR base, then the integration branch. Include commits since the merge base plus staged, unstaged and untracked changes.
- Explicit paths filter that range. **Paths from the checkpoint hook cover only uncommitted changes, including new files.**

For `--changed-since <ref>`, use the selected base and run against the target tree. Substitute explicit paths for the flag on path reviews. Check new files separately. **A report that includes unrelated edits cannot clear a single commit.**

Review what you can establish. Report unknown bases, exclusions and checks that could not isolate the target.
