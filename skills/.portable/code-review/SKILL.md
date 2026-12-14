---
name: code-review
description: "Read-only defect review. Find a concrete failure, try to disprove it and report the evidence."
---

# Code Review

**Which consumer loses a guarantee, and when?** Use Main's review scope and the agreements in force at this stage. Report findings without editing.

1. **Find a counterexample.** Trace an input, execution order or downstream use that breaks a promise. Include silent changes to data meaning, compatibility, validation and scope. Distinguish agreed stubs from hidden decisions. Check claims in docs and PRs against behavior.
2. **Challenge the evidence.** Try a violation the tests might accept and an equivalent implementation they might reject. Use current mutation results when available.
3. **Try to refute the finding.** Trace the case or run a minimal read-only reproduction in the same pass. Ask Main for separate verification only for deep investigation in another subsystem.

Group by cause, highest impact first. Give file, line, consequence and reproduction or missing evidence. Separate confirmed from plausible findings. Drop refuted claims. State coverage and gaps even when no findings remain.
