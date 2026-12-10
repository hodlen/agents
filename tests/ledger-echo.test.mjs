// The ledger-echo hook is a stateless reminder in two layers: an edit tool that writes a
// ledger CONTRACT.md gets one, and a Stop after a recent contract change gets one more
// when the final message neither echoes nor says there was no agreement update.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readdir, rm, utimes, writeFile } from 'node:fs/promises';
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

test('at Stop, a recent contract change without an echo gets one more reminder', async t => {
  const { contract, run } = await sandbox(t);
  const stop = (extra) => run({ hook_event_name: 'Stop', ...extra });
  assert.equal(stop({ last_assistant_message: 'Done.' }), null, 'no recent contract');

  await writeFile(contract, '- `csv-legacy`: old columns\n');   // a script or shell write counts too
  const out = stop({ last_assistant_message: 'Done. Exports stream now.' });
  assert.equal(out.decision, 'block');
  assert.match(out.reason, /refunds-2026-11-18\/CONTRACT\.md[\s\S]*No agreement updates/);

  assert.equal(stop({ last_assistant_message: 'Done.', stop_hook_active: true }), null, 'once per stop');
  assert.equal(stop({ last_assistant_message: 'Recorded:\n- add `csv-legacy`: exports keep the old columns.' }), null, 'an echo passes');
  assert.equal(stop({ last_assistant_message: 'Marked the task done. No agreement updates.' }), null, 'so does saying there was none');
  assert.equal(stop({}), null, 'an unknown final message passes');

  const old = new Date(Date.now() - 31 * 60 * 1000);
  await utimes(contract, old, old);
  assert.equal(stop({ last_assistant_message: 'Done.' }), null, 'an older change passes');
});

test('an echo near the start of a long final message passes Stop', async t => {
  const { contract, run } = await sandbox(t);
  await writeFile(contract, '- audit: agreed');
  const message = 'add audit: agreed\n' + 'details\n'.repeat(32000);
  assert.equal(run({ hook_event_name: 'Stop', last_assistant_message: message }), null);
});
