// The checkpoint hook counts only lines the agent writes through edit tools. User git
// operations, tool output, and work that predates the session never trigger it.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const hook = fileURLToPath(new URL('../hooks/checkpoint.sh', import.meta.url));
const lines = (tag, n) => Array.from({ length: n }, (_, i) => `${tag} ${i}`).join('\n') + '\n';

async function repo(t) {
  const home = await mkdtemp(join(tmpdir(), 'checkpoint-'));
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

test('lines the agent writes trigger checkpoint once per interval, naming the files', async t => {
  const { dir, run, write, stop } = await repo(t);
  write(join(dir, 'src.py'), lines('agent', 301));
  assert.equal(stop(), null, '301 new lines alone trigger no review');
  write(join(dir, 'other.py'), lines('agent', 499));
  const reason = stop();
  assert.match(reason, /changed 800 lines since the last checkpoint\. Run `\/checkpoint src\.py other\.py`/);
  assert.match(reason, /uncommitted changes only/i);
  assert.doesNotMatch(reason, /clean-room|simplify/);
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

test('only explicit checkpoint invocations start a new count', async t => {
  const { dir, run, write, stop } = await repo(t);
  write(join(dir, 'old.py'), lines('agent', 800));
  for (const invocation of [
    { hook_event_name: 'UserPromptSubmit', prompt: '/checkpoint' },
    { hook_event_name: 'UserPromptSubmit', prompt: '$checkpoint src.py' },
    { hook_event_name: 'PostToolUse', tool_name: 'Skill', tool_input: { skill: 'checkpoint' } },
  ]) {
    run(invocation);
    write(join(dir, 'src.py'), lines('agent', 799));
    assert.equal(stop(), null, JSON.stringify(invocation));
    write(join(dir, 'src.py'), lines('agent', 1));
    assert.match(stop(), /changed 800 lines since the last checkpoint\. Run `\/checkpoint src\.py`/);
  }
});

test('reading or mentioning checkpoint leaves earlier edits pending', async t => {
  const { dir, run, write, stop } = await repo(t);
  write(join(dir, 'before.py'), lines('agent', 799));
  run({ hook_event_name: 'PostToolUse', tool_name: 'Read', tool_input: { file_path: '/home/u/.claude/skills/checkpoint/SKILL.md' } });
  run({ hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_input: { command: 'cat ~/.agents/skills/checkpoint/SKILL.md' } });
  run({ hook_event_name: 'UserPromptSubmit', prompt: 'What does /checkpoint do?' });
  run({ hook_event_name: 'PostToolUse', tool_name: 'Skill', tool_input: { skill: 'save-checkpoint' } });
  write(join(dir, 'after.py'), lines('agent', 1));
  assert.match(stop(), /changed 800 lines since the last checkpoint\. Run `\/checkpoint before\.py after\.py`/);
});

test('Codex patches count additions and deletions across code and prose', async t => {
  const { dir, run, stop } = await repo(t);
  await mkdir(join(dir, 'src'));   // the patch has been applied when PostToolUse runs
  const patch = ['*** Begin Patch', '*** Add File: src/new.py', ...lines('+new', 320).trim().split('\n').map(l => '+' + l),
    '*** Update File: README.md', '@@', ...lines('doc', 480).trim().split('\n').map(l => '-' + l), '*** End Patch'].join('\n');
  run({ hook_event_name: 'PostToolUse', tool_name: 'apply_patch', tool_input: { command: patch } });
  const reason = stop();
  assert.match(reason, /changed 800 lines/);
  assert.match(reason, /src\/new\.py/);
  assert.match(reason, /README\.md/);
});

test('edits without structured patches count replaced lines in each edit', async t => {
  const { run, stop } = await repo(t);
  const edit = { old_string: lines('old', 150), new_string: lines('new', 100) };
  run({ hook_event_name: 'PostToolUse', tool_name: 'MultiEdit', tool_input: { file_path: 'app.py', edits: [edit, edit] } });
  assert.equal(stop(), null);
  run({ hook_event_name: 'PostToolUse', tool_name: 'Edit', tool_input: {
    file_path: 'app.py', old_string: lines('old', 300), new_string: '',
  } });
  assert.match(stop(), /changed 800 lines/);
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
