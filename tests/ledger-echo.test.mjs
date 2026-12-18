import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const hook = fileURLToPath(new URL('../hooks/ledger-echo.sh', import.meta.url));

async function sandbox(t) {
  const home = await mkdtemp(join(tmpdir(), 'ledger-echo-'));
  t.after(() => rm(home, { recursive: true, force: true }));
  const env = { ...process.env, HOME: home, XDG_STATE_HOME: join(home, 'state'), XDG_CACHE_HOME: join(home, 'cache') };
  const ledger = join(home, 'state/agents/shop/refunds-2026-11-18');
  await mkdir(ledger, { recursive: true });
  const run = (event) => {
    const result = spawnSync(hook, { input: JSON.stringify({ hook_event_name: 'PostToolUse', cwd: home, ...event }), env, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim() ? JSON.parse(result.stdout) : null;
  };
  return { home, ledger, contract: join(ledger, 'CONTRACT.md'), run };
}

test('an edit tool that writes a ledger contract gets a required echo', async t => {
  const { contract, run } = await sandbox(t);
  for (const event of [
    { tool_name: 'Edit', tool_input: { file_path: contract, old_string: 'a', new_string: 'b' } },
    { tool_name: 'apply_patch', tool_input: { command: '*** Begin Patch\n*** Update File: state/agents/shop/refunds-2026-11-18/CONTRACT.md\n@@\n-a\n+b\n*** End Patch' } },
  ]) {
    const out = run(event);
    assert.equal(out.decision, 'block');
    assert.match(out.reason, /^\[REQUIRED\] You just edited the ledger contract .*refunds-2026-11-18\/CONTRACT\.md\./);
    assert.match(out.reason, /- <add\|change\|retire> <id>: <one-line text>[\s\S]*"No agreement updates\."/);
  }
});

test('reads, shell calls, and contracts outside the ledgers stay silent, and nothing is stored', async t => {
  const { home, contract, run } = await sandbox(t);
  assert.equal(run({ tool_name: 'Bash', tool_input: { command: `cat ${contract}` } }), null);
  assert.equal(run({ tool_name: 'Edit', tool_input: { file_path: join(home, 'CONTRACT.md') } }), null);
  assert.equal(run({ tool_name: 'Edit', tool_input: { file_path: '/repo/src/app.py' } }), null);
  assert.deepEqual(await readdir(home), ['state']);
});

test('Stop ignores concurrent writes, earlier turns, reads and failed edits', async t => {
  const { home, contract, run } = await sandbox(t);
  const transcript_path = join(home, 'session.jsonl');
  const edit = { type: 'FileChange', status: 'completed', changes: { [contract]: { type: 'add' } } };
  const codex = (turn_id, item) => ({ type: 'event_msg', payload: { type: 'item_completed', turn_id, item } });
  await writeFile(contract, 'updated');
  await writeFile(transcript_path, [
    codex('abc', edit),
    codex('ab', { ...edit, status: 'failed' }),
    codex('move', { ...edit, changes: { draft: { type: 'update', move_path: contract } } }),
    codex('outside', { ...edit, changes: { [join(home, 'CONTRACT.md')]: { type: 'add' } } }),
    { type: 'user', promptId: 'pqr', toolUseResult: { filePath: contract, structuredPatch: [] } },
    { type: 'user', promptId: 'pq', toolUseResult: { file: { filePath: contract }, type: 'text' } },
  ].map(row => JSON.stringify(row)).join('\n'));
  const stop = extra => run({ hook_event_name: 'Stop', transcript_path, last_assistant_message: 'Done.', ...extra });
  assert.equal(stop({ turn_id: 'other' }), null, 'a concurrent edit is not ours');
  assert.equal(stop({ turn_id: 'ab' }), null, 'a failed patch did not write');
  assert.equal(stop({ prompt_id: 'pq' }), null, 'reading the same contract in a later turn');
  assert.equal(stop({ turn_id: 'outside' }), null, 'outside the ledger');
  assert.equal(stop({}), null, 'missing turn');
  assert.equal(stop({ turn_id: 'abc', transcript_path: null }), null, 'missing transcript');
  assert.equal(stop({ turn_id: 'move' }).decision, 'block');

  for (const turn of [{ turn_id: 'abc' }, { prompt_id: 'pqr' }]) {
    const out = stop(turn);
    assert.equal(out.decision, 'block');
    assert.match(out.reason, /refunds-2026-11-18\/CONTRACT\.md[\s\S]*No agreement updates/);
    assert.equal(stop({ ...turn, stop_hook_active: true }), null);
    assert.equal(stop({ ...turn, last_assistant_message: 'add audit: agreed\n' + 'details\n'.repeat(32000) }), null);
    assert.equal(stop({ ...turn, last_assistant_message: 'No agreement updates.' }), null);
    assert.equal(stop({ ...turn, last_assistant_message: null }), null);
  }
  assert.deepEqual((await readdir(home)).sort(), ['session.jsonl', 'state']);
});
