// install.py promises a rerunnable install: a second run in the same shell,
// before PATH picks up uv's tool directory, still merges every setting, and
// leaves each file as the first run did. It also replaces gate hooks left by a
// moved checkout without touching the user's other hooks, and lets Claude Code
// reach the resolved temp dir that scratch links point into. Integration check:
// it installs the real tools, so it needs uv and network access.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, realpathSync } from 'node:fs';
import { lstat, mkdir, mkdtemp, readFile, readlink, rm, symlink, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('..', import.meta.url));
const hasUv = spawnSync('uv', ['--version']).status === 0;
const checkpoint = join(repo, 'hooks/checkpoint.sh');
const staleGate = '/moved/coding-prompts/hooks/cleanup-gate.sh';

// Keep network settings, but send every write the installer makes into `home`.
// PATH stays as is, so it lacks the tool directory the first run adds to shell files.
function isolated(home) {
  const env = { ...process.env, HOME: home, SHELL: '/bin/bash' };
  for (const name of ['XDG_CONFIG_HOME', 'XDG_DATA_HOME', 'XDG_STATE_HOME', 'UV_TOOL_DIR', 'UV_TOOL_BIN_DIR', 'GIT_CONFIG_GLOBAL']) {
    delete env[name];
  }
  // Shared caches only save downloads.
  env.UV_CACHE_DIR ??= join(homedir(), '.cache/uv');
  env.XDG_CACHE_HOME ??= join(homedir(), '.cache');
  return env;
}

test('a second install in an unrefreshed shell completes with the same files', { skip: !hasUv && 'uv is not installed', timeout: 600_000 }, async t => {
  const home = await mkdtemp(join(tmpdir(), 'agents-install-'));
  t.after(() => rm(home, { recursive: true, force: true }));
  const echo = join(repo, 'hooks/ledger-echo.sh');
  for (const root of ['.agents', '.claude']) {
    await mkdir(join(home, root, 'skills'), { recursive: true });
  }
  const retired = join(home, '.agents/skills/code-review');
  const custom = join(home, '.claude/skills/cleanup');
  await symlink(join(repo, 'skills/.portable/code-review'), retired);
  await symlink(join(repo, 'skills/cleanup'), join(home, '.agents/skills/cleanup'));
  await symlink('/another/checkout/skills/cleanup', custom);
  await mkdir(join(home, '.codex/agents'), { recursive: true });
  await symlink(join(repo, 'agents/codex/reviewer.toml'), join(home, '.codex/agents/reviewer.toml'));
  await writeFile(join(home, '.codex/config.toml'), '[features]\nhooks = true\nomit_skill_descriptions = true\n');
  await writeFile(join(home, '.codex/hooks.json'), JSON.stringify({
    hooks: { Stop: [{ matcher: '', hooks: [{ type: 'command', command: '/moved/agents/hooks/checkpoint.sh' }] }] },
  }));
  await writeFile(join(home, '.claude/settings.json'), JSON.stringify({
    permissions: { deny: ['Bash(git apply:*)', 'Bash(git apply --cached *)'], allow: ['Bash(git status)'] },
    hooks: {
      SessionStart: [{ matcher: '', hooks: [{ type: 'command', command: staleGate }] }],
      PostToolUse: [
        { matcher: 'Edit|Write|MultiEdit|Bash', hooks: [{ type: 'command', command: echo }] },
        { matcher: 'Edit|Write|MultiEdit|apply_patch|Bash|Skill|Read', hooks: [{ type: 'command', command: checkpoint }] },
      ],
      Stop: [
        { matcher: '', hooks: [{ type: 'command', command: staleGate }] },
        { matcher: '', hooks: [{ type: 'command', command: '/usr/bin/true' }] },
        { matcher: 'kept-empty', hooks: [] },
      ],
    },
  }));
  const install = () => spawnSync(join(repo, 'install.py'), {
    cwd: home,
    encoding: 'utf8',
    env: isolated(home),
  });
  const managed = ['.claude/settings.json', '.codex/hooks.json', '.codex/config.toml', '.config/git/ignore'];
  const snapshot = async () => Promise.all(managed.map(path => readFile(join(home, path), 'utf8')));

  const first = install();
  assert.equal(first.status, 0, first.stderr);
  const afterFirst = await snapshot();
  const second = install();
  assert.equal(second.status, 0, second.stderr);
  assert.deepEqual(await snapshot(), afterFirst);
  const config = spawnSync('uv', ['run', '--no-project', '--python', '>=3.11', 'python', '-c',
    'import json, tomllib, sys; print(json.dumps(tomllib.loads(sys.stdin.read())["features"]))'],
    { input: afterFirst[2], encoding: 'utf8', cwd: home, env: isolated(home) });
  assert.equal(config.status, 0, config.stderr);
  const features = JSON.parse(config.stdout);
  assert.equal(features.hooks, true);
  assert.equal(features.omit_skill_descriptions, false);
  for (const role of ['explorer', 'reviewer', 'worker']) {
    const filename = role + '.toml';
    const installed = join(home, '.codex/agents', filename);
    assert.ok((await lstat(installed)).isFile(), role + ' must load without following symlinks');
    assert.equal(await readFile(installed, 'utf8'), await readFile(join(repo, 'agents/codex', filename), 'utf8'));
  }

  for (const root of ['.agents', '.claude']) {
    for (const skill of ['checkpoint', 'audit', 'simplify', 'verify']) {
      const entry = join(home, root, 'skills', skill, 'SKILL.md');
      assert.equal(realpathSync(entry), realpathSync(join(repo, 'skills', skill, 'SKILL.md')));
    }
  }
  for (const link of [retired, join(home, '.agents/skills/cleanup')]) {
    await assert.rejects(lstat(link), { code: 'ENOENT' });
  }
  assert.equal(await readlink(custom), '/another/checkout/skills/cleanup');

  const settings = JSON.parse(afterFirst[0]);
  const { deny, allow } = settings.permissions;
  assert.ok(!deny.includes('Bash(git apply:*)'), 'the old blanket deny blocks worktree patches');
  assert.ok(deny.includes('Bash(git apply --cached *)'), 'keep narrower user restrictions');
  assert.ok(deny.includes('Bash(git add:*)'), 'keep staging under user control');
  assert.deepEqual(allow, ['Bash(git status)'], 'removing a deny must preserve existing approvals');
  const stop = settings.hooks.Stop.flatMap(group => group.hooks.map(hook => hook.command));
  assert.ok(stop.includes('/usr/bin/true'));
  assert.ok(settings.hooks.Stop.some(group => group.matcher === 'kept-empty'));
  for (const file of afterFirst.slice(0, 2)) {
    const { hooks } = JSON.parse(file);
    assert.doesNotMatch(file, /cleanup-gate\.sh/);
    for (const event of ['PostToolUse', 'Stop', 'UserPromptSubmit']) {
      const commands = hooks[event].flatMap(group => group.hooks.map(hook => hook.command));
      assert.deepEqual(commands.filter(c => c.endsWith('/hooks/checkpoint.sh')), [checkpoint]);
    }
    const post = hooks.PostToolUse.flatMap(group => group.hooks.map(hook => [group.matcher, hook.command]));
    assert.deepEqual(post.filter(([, command]) => command === checkpoint), [['Edit|Write|MultiEdit|apply_patch|Skill', checkpoint]]);
    assert.deepEqual(post.filter(([, command]) => command.endsWith('ledger-echo.sh')), [['Edit|Write|MultiEdit|apply_patch', echo]]);
  }
  // Scratch links resolve into the temp dir; an unresolved /var/folders entry
  // on macOS would still leave them outside Claude Code's working directories.
  assert.ok(settings.permissions.additionalDirectories.includes(realpathSync(tmpdir())));
  const ignored = afterFirst[3].split('\n');
  for (const pattern of ['/.metrics/', '/.coverage', '/target/coverage/']) {
    assert.equal(ignored.filter(line => line === pattern).length, 1, pattern);
  }
  for (const tool of ['crapper', 'dryer', 'mutator']) {
    assert.ok(existsSync(join(home, '.local/bin', tool)), tool);
  }
});
