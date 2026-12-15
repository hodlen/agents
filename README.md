# agents

Personal instructions, skills, and hooks for Codex and Claude Code, built around explicit contracts and evidence-based review.

## Install

Requires Git and [uv](https://docs.astral.sh/uv/).

```sh
git clone https://github.com/hodlen/agents.git
cd agents
./install.py
```

The installer links instructions and skills, merges user settings and hooks, and installs `crapper`, `dryer`, and `mutator` for code analysis. Keep the checkout in place because the installed links point to it.

## Contents

- [AGENTS.md](AGENTS.md): shared coding principles and workflow.
- [skills/](skills/): stage reviews, verification, and language-specific guidance.
- [hooks/](hooks/) and [settings/](settings/): checkpoint reminders, ledger contract echoes, and agent permissions.

## Skills

| Skill | Purpose |
| --- | --- |
| [html-plan](skills/html-plan/SKILL.md) | Build an interactive implementation plan with concrete examples and decisions to review. |
| [checkpoint](skills/checkpoint/SKILL.md) | Prepare a design, implementation or delivery for review. Combine the checks still needed. |
| [audit](skills/audit/SKILL.md) | Independently challenge a proposal or change against its contract and report counterexamples. |
| [simplify](skills/simplify/SKILL.md) | Compare simpler designs, tests and implementations. Apply authorized simplifications. |
| [verify](skills/verify/SKILL.md) | Check assumptions, run behavioral and integration checks, and investigate surviving mutations. |
| [ship](skills/ship/SKILL.md) | Create or continue a PR, run reviews, and resolve feedback and CI; merge only with approval. |
| [python-patterns](skills/python-patterns/SKILL.md) | Handle Python helper scope, compatibility, cached resource lifetimes, and pandas behavior. |
| [marimo-patterns](skills/marimo-patterns/SKILL.md) | Keep Marimo cell dependencies, state, display, and notebook execution correct. |
| [data-engineering](skills/data-engineering/SKILL.md) | Preserve data meaning across joins, time handling, conversions, aggregation, and reruns. |
| [writing](skills/writing/SKILL.md) | Write docs, skills, and PR text whose skim path carries the essentials in one minute. |
