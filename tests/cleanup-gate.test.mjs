// The cleanup gate counts only lines the agent writes through edit tools. User git
// operations, tool output, and work that predates the session never trigger it.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const hook = fileURLToPath(new URL('../hooks/cleanup-gate.sh', import.meta.url));
const lines = (tag, n) => Array.from({ length: n }, (_, i) => `${tag} ${i}`).join('\n') + '\n';

async function repo(t) {
  const home = await mkdtemp(join(tmpdir(), 'cleanup-gate-'));
  t.after(() => rm(home, { recursive: true, force: true }));
  const dir = join(home, 'repo');
  await mkdir(dir);
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' });
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 'a@b.c');
  git('config', 'user.name', 'a');
  await writeFile(join(dir, '.gitignore'), '.metrics/\n');
  await writeFile(join(dir, 'app.py'), lines('base', 10));
  git('add', '.');
  git('commit', '-qm', 'init');
  const env = { ...process.env, XDG_CACHE_HOME: join(home, 'cache') };
  const run = (event) => {
    const result = spawnSync(hook, {
      input: JSON.stringify({ session_id: 's1', cwd: dir, ...event }), env, encoding: 'utf8',
    });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim() ? JSON.parse(result.stdout).reason : null;
  };
  const write = (file_path, content) => run({ hook_event_name: 'PostToolUse', tool_name: 'Write', tool_input: { file_path, content } });
  const stop = () => run({ hook_event_name: 'Stop' });
  return { dir, git, run, write, stop, home };
}

test('lines the agent writes trigger cleanup once per interval, naming the files', async t => {
  const { dir, run, write, stop } = await repo(t);
  write(join(dir, 'src.py'), lines('agent', 250));
  assert.equal(stop(), null, '250 lines stay under both thresholds');
  write(join(dir, 'other.py'), lines('agent', 650));
  const reason = stop();
  assert.match(reason, /changed 900 lines without a cleanup pass\. Run `\/cleanup src\.py other\.py`/);
  assert.match(reason, /grew by 900 net lines/);
  assert.equal(run({ hook_event_name: 'Stop', stop_hook_active: true }), null, 'a Stop the gate itself caused stays silent');
  assert.equal(stop(), null, 'the next Stop within the interval stays silent');
});

test('user git operations, tool output, and earlier work never count', async t => {
  const { dir, git, write, stop, home } = await repo(t);
  await writeFile(join(dir, 'wip.py'), lines('user', 400));   // the user's uncommitted work
  git('checkout', '-qb', 'feature');
  await writeFile(join(dir, 'feature.py'), lines('feature', 1000));
  git('add', 'feature.py');
  git('commit', '-qm', 'feature');
  git('checkout', '-q', 'main');
  git('merge', '-q', '--no-edit', 'feature');                    // the user merges mid-session
  await writeFile(join(dir, 'run.log'), lines('log', 900));      // a test run's log
  write(join(dir, '.metrics/report.txt'), lines('metric', 900)); // ignored
  write(join(home, 'ledger.md'), lines('ledger', 900));          // outside the repository
  assert.equal(stop(), null);
});

test('/cleanup re-arms the gate however it is invoked', async t => {
  const { dir, run, write, stop } = await repo(t);
  for (const rearm of [
    { hook_event_name: 'UserPromptSubmit', prompt: '/cleanup' },
    { hook_event_name: 'PostToolUse', tool_name: 'Skill', tool_input: { skill: 'cleanup' } },
    { hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_input: { command: 'cat ~/.agents/skills/cleanup/SKILL.md' } },
    { hook_event_name: 'PostToolUse', tool_name: 'Read', tool_input: { file_path: '/home/u/.claude/skills/cleanup/SKILL.md' } },
  ]) {
    write(join(dir, 'src.py'), lines('agent', 900));
    run(rearm);
    assert.equal(stop(), null, JSON.stringify(rearm));
  }
});

test('Codex patches and edit diffs count only what they change; prose adds no net code', async t => {
  const { dir, run, stop } = await repo(t);
  await mkdir(join(dir, 'src'));   // the patch has been applied when PostToolUse runs
  const patch = ['*** Begin Patch', '*** Add File: src/new.py', ...lines('+new', 320).trim().split('\n').map(l => '+' + l),
    '*** Update File: README.md', '@@', ...lines('+doc', 200).trim().split('\n').map(l => '+' + l), '*** End Patch'].join('\n');
  run({ hook_event_name: 'PostToolUse', tool_name: 'apply_patch', tool_input: { command: patch } });
  const reason = stop();
  assert.doesNotMatch(reason ?? '', /without a cleanup pass/, '520 lines stay under the cleanup threshold');
  assert.match(reason, /grew by 320 net lines/);
});

test('an edit counts its structured patch when the host reports one', async t => {
  const { dir, run, stop } = await repo(t);
  const big = 'x\n'.repeat(900);
  run({
    hook_event_name: 'PostToolUse', tool_name: 'Edit',
    tool_input: { file_path: join(dir, 'app.py'), old_string: big, new_string: big + 'y\n' },
    tool_response: { structuredPatch: [{ lines: [' x', '+y'] }] },
  });
  assert.equal(stop(), null, 'one added line, not 1801');
  run({
    hook_event_name: 'PostToolUse', tool_name: 'Write',
    tool_input: { file_path: join(dir, 'app.py'), content: big + 'z\n' },
    tool_response: { type: 'update', structuredPatch: [{ lines: [' x', '-y', '+z'] }] },
  });
  assert.equal(stop(), null, 'a Write over an existing file counts its patch, not its whole content');
});
