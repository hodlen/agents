#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["tomlkit>=0.13"]
# ///
"""Install the shared agent configuration and pinned global quality tools.

Run ./install.py from any directory with uv on PATH. Existing JSON settings
are merged, TOML comments are preserved, and unchanged files are left alone.
Skills are linked individually so unrelated installations remain available.
Worktree-local .metrics directories are added to the user's global Git ignores.
"""

import json
import os
from pathlib import Path
import subprocess
from tempfile import NamedTemporaryFile, gettempdir

import tomlkit


def main() -> None:
    """Install tools and merge configuration for the current user's home.

    Tool installation and parser downloads may use the network. Failures and
    malformed configurations propagate; each changed config file is replaced
    atomically. Existing links and files at managed link destinations are
    replaced, while real directories at those destinations cause an error.
    """
    repo = Path(__file__).resolve().parent
    user_dir = Path.home()
    state = Path(os.environ.get("XDG_STATE_HOME") or user_dir / ".local/state") / "agents"
    # Forks of the unclebob tools; crapper and mutator carry --changed-since.
    # Each install follows the forks' default branches.
    packages = {
        name: f"{name} @ git+https://github.com/hodlen/{name}"
        for name in ("crapper", "dryer", "mutator")
    }
    # mutator imports crapper; exporting all three from one environment keeps
    # that undeclared upstream dependency available without sibling checkouts.
    subprocess.run([
        "uv", "tool", "install", "--python", ">=3.11",
        # The installer, crapper and dryer use download(), removed in v2.
        "--with", "tree-sitter-language-pack>=1.22.1,<2",
        "--with-executables-from", packages["crapper"],
        "--with-executables-from", packages["dryer"], packages["mutator"],
    ], check=True)
    tool_dir = Path(subprocess.check_output(["uv", "tool", "dir"], text=True).strip())
    # Preload grammars during installation so analysis can run without downloads.
    subprocess.run([
        str(tool_dir / "mutator/bin/python"), "-c",
        "import tree_sitter_language_pack as t; "
        "t.download(['python', 'java', 'go', 'typescript', 'tsx', 'javascript', 'rust', 'clojure'])",
    ], check=True)

    def write_if_changed(path: Path, content: str, *, replace_symlink: bool = False) -> None:
        if not (replace_symlink and path.is_symlink()):
            if path.exists() and path.read_text(encoding="utf-8") == content:
                return
        path.parent.mkdir(parents=True, exist_ok=True)
        with NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent, delete=False) as output:
            output.write(content)
        Path(output.name).replace(path)

    def read_json(path: Path) -> dict:
        return json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}

    excludes = subprocess.run(
        ["git", "config", "--global", "--path", "--get", "core.excludesFile"],
        text=True, capture_output=True,
    )
    if excludes.returncode == 1:
        config_home = Path(os.environ.get("XDG_CONFIG_HOME") or user_dir / ".config")
        ignore_path = config_home / "git/ignore"
    else:
        excludes.check_returncode()
        ignore_path = Path(excludes.stdout.rstrip("\n"))
    # Follow an existing symlink so installing does not replace the user's link.
    ignore_path = ignore_path.resolve()
    ignored = ignore_path.read_text(encoding="utf-8") if ignore_path.exists() else ""
    # Tool metrics and the coverage reports they read stay out of status, commits,
    # and the checkpoint hook's line count.
    missing = [
        pattern for pattern in ("/.metrics/", "/.coverage", "/target/coverage/")
        if pattern not in ignored.splitlines()
    ]
    if missing:
        separator = "\n" if ignored and not ignored.endswith("\n") else ""
        write_if_changed(ignore_path, ignored + separator + "".join(f"{pattern}\n" for pattern in missing))

    def default_if_null(settings: dict, key: str, empty):
        if settings.get(key) is None:
            settings[key] = empty
        return settings[key]

    # Each hook script runs on these events; the matcher selects tools for tool events.
    # Codex reports file edits as apply_patch; newer versions also match them as Edit or Write.
    edits = "Edit|Write|MultiEdit|apply_patch"
    hook_events = {
        "cleanup-gate.sh": {},  # Remove registrations under the retired name.
        "checkpoint.sh": {"PostToolUse": f"{edits}|Skill", "UserPromptSubmit": "", "Stop": ""},
        "ledger-echo.sh": {"PostToolUse": edits, "Stop": ""},
    }

    def prune(groups: list, drop) -> None:
        """Remove the hooks drop selects by group and command, and the groups that leaves empty."""
        emptied = []
        for group in groups:
            current = group.get("hooks") or []
            kept = [hook for hook in current if not drop(group, str(hook.get("command", "")))]
            if len(kept) != len(current):
                group["hooks"] = kept
                if not kept:
                    emptied.append(id(group))
        groups[:] = [group for group in groups if id(group) not in emptied]

    def merge_hooks(settings: dict) -> None:
        hooks = default_if_null(settings, "hooks", {})
        for script, events in hook_events.items():
            command = str(repo / "hooks" / script)
            for event, groups in hooks.items():
                if isinstance(groups, list):
                    # Drop entries a moved checkout left behind, events the script no longer uses, and old matchers.
                    prune(groups, lambda group, c: c.endswith(f"/hooks/{script}")
                          and (c != command or event not in events or group.get("matcher", "") != events[event]))
            for event, matcher in events.items():
                groups = default_if_null(hooks, event, [])
                if not any(
                    hook.get("command") == command
                    for group in groups for hook in (group.get("hooks") or [])
                ):
                    groups.append({"matcher": matcher, "hooks": [{"type": "command", "command": command, "timeout": 10}]})

    claude_path = user_dir / ".claude/settings.json"
    claude = read_json(claude_path)
    permissions = default_if_null(claude, "permissions", {})
    denied = default_if_null(permissions, "deny", [])
    if not isinstance(denied, list):
        raise TypeError("permissions.deny must be an array")
    denied[:] = [rule for rule in denied if rule != "Bash(git apply:*)"]
    for rule in json.loads((repo / "settings/claude-deny.json").read_text(encoding="utf-8")):
        if rule not in denied:
            denied.append(rule)
    directories = default_if_null(permissions, "additionalDirectories", [])
    # AGENTS.md creates scratch under ${TMPDIR:-/tmp} and links it from the
    # state directory. Claude Code checks a link's resolved target, and macOS
    # resolves TMPDIR from /var/folders to /private/var/folders. Codex's
    # workspace-write sandbox already permits TMPDIR, so its roots omit it.
    scratch = Path(gettempdir()).resolve()
    for directory in (str(state), str(scratch)):
        if directory not in directories:
            directories.append(directory)
    merge_hooks(claude)
    write_if_changed(claude_path, json.dumps(claude, indent=2, ensure_ascii=False) + "\n")

    hooks_path = user_dir / ".codex/hooks.json"
    hooks = read_json(hooks_path)
    merge_hooks(hooks)
    write_if_changed(hooks_path, json.dumps(hooks, indent=2, ensure_ascii=False) + "\n")

    config_path = user_dir / ".codex/config.toml"
    config = tomlkit.parse(config_path.read_text(encoding="utf-8") if config_path.exists() else "")
    config.setdefault("features", tomlkit.table())["omit_skill_descriptions"] = False
    sandbox = config.setdefault("sandbox_workspace_write", tomlkit.table())
    roots = sandbox.setdefault("writable_roots", tomlkit.array())
    if str(state) not in roots:
        roots.append(str(state))
    write_if_changed(config_path, tomlkit.dumps(config))

    def link(source: Path, destination: Path) -> None:
        destination.parent.mkdir(parents=True, exist_ok=True)
        if destination.is_symlink() and destination.readlink() == source:
            return
        destination.unlink(missing_ok=True)
        destination.symlink_to(source, target_is_directory=source.is_dir())

    state.mkdir(parents=True, exist_ok=True)
    link(repo / "AGENTS.md", user_dir / ".claude/CLAUDE.md")
    link(repo / "AGENTS.md", user_dir / ".codex/AGENTS.md")
    for source in sorted((repo / "agents/codex").glob("*.toml")):
        # Codex refuses to follow symlinks when it opens a role.
        write_if_changed(
            user_dir / ".codex/agents" / source.name, source.read_text(encoding="utf-8"), replace_symlink=True,
        )
    link(repo / "settings/codex-deny.rules", user_dir / ".codex/rules/coding-prompts.rules")
    # Retire only skill links installed by this checkout.
    for root, source in ((".claude", "cleanup"), (".agents", "cleanup"), (".agents", ".portable/code-review")):
        previous = repo / "skills" / source
        installed = user_dir / root / "skills" / previous.name
        if installed.is_symlink() and installed.readlink() == previous:
            installed.unlink()
    for source in sorted((repo / "skills").iterdir()):
        if source.is_dir() and not source.name.startswith("."):
            link(source, user_dir / ".claude/skills" / source.name)
            link(source, user_dir / ".agents/skills" / source.name)
    for source in sorted((repo / "skills/.portable").glob("*")):
        if source.is_dir() and not source.name.startswith("."):
            link(source, user_dir / ".agents/skills" / source.name)
    for source in sorted((repo / "commands").glob("*")):
        if not source.name.startswith("."):
            link(source, user_dir / ".claude/commands" / source.name)

    # Last, and not fatal: uv exits 2 when shell files are already updated but
    # this shell's PATH predates them, as on a rerun before restarting.
    if subprocess.run(["uv", "tool", "update-shell"]).returncode != 0:
        print("Put the directory from `uv tool dir --bin` on PATH to use the tools.")


if __name__ == "__main__":
    main()
