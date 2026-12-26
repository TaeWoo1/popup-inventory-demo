import test from 'node:test';
import assert from 'node:assert/strict';
import { createInventory, item } from './inventory.mjs';
import { localServer } from './server.mjs';

const sale = { id: 'S1', venue: 'seoul' };
const receipt = { id: 'R1', venue: 'seoul', item, quantity: 3 };
const applied = { status: 200, body: { replayed: false } };
const replay = { status: 200, body: { replayed: true } };
const conflict = { status: 409, body: { error: 'conflict' } };

async function connect(t) {
  const server = localServer();
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  return async (path, data) => {
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path,
      data === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(data) });
    return { status: response.status, body: await response.json() };
  };
}

test('HTTP walkthrough, including a late sale after the receipt', async t => {
  const api = await connect(t);
  const check = async seoul => assert.deepEqual(await api('stock'),
    { status: 200, body: { item, venues: { seoul, busan: 2 } } });
  await check(1);
  for (const [kind, data, expected, left] of [
    ['sales', sale, applied, 0],
    ['sales', sale, replay, 0],
    ['sales', { ...sale, id: 'S2' }, conflict, 0],
    ['receipts', receipt, applied, 3],
    ['receipts', receipt, replay, 3],
    ['sales', sale, replay, 3],
    ['sales', { ...sale, venue: 'busan' }, conflict, 3],
    ['receipts', { ...receipt, quantity: 4 }, conflict, 3],
  ]) {
    assert.deepEqual(await api(kind, data), expected);
    await check(left);
  }
});

test('two concurrent HTTP requests for the last unit in one process', async t => {
  const api = await connect(t);
  const results = await Promise.all([api('sales', sale), api('sales', { ...sale, id: 'S2' })]);
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
  assert.deepEqual((await api('stock')).body.venues, { seoul: 0, busan: 2 });
});

test('a failed sale can succeed after restock', () => {
  const { submit, snapshot } = createInventory();
  const later = { ...sale, id: 'S2' };
  submit('sales', sale);
  assert.deepEqual(submit('sales', later), conflict);
  submit('receipts', receipt);
  assert.deepEqual(submit('sales', later), applied);
  assert.deepEqual(snapshot().venues, { seoul: 2, busan: 2 });
});

test('sale IDs and receipt IDs have separate scopes', () => {
  const { submit, snapshot } = createInventory();
  assert.deepEqual(submit('sales', sale), applied);
  assert.deepEqual(submit('receipts', { ...receipt, id: sale.id, venue: 'busan' }), applied);
  assert.deepEqual(snapshot().venues, { seoul: 0, busan: 5 });
});

test('invalid inputs leave stock unchanged', () => {
  const { submit, snapshot } = createInventory();
  for (const patch of [{ venue: 'unknown' }, { item: 'unknown' }, { id: '' },
    { quantity: 0 }, { quantity: -1 }, { quantity: 1.2 }, { quantity: '3' }]) {
    assert.equal(submit('receipts', { ...receipt, ...patch }).status, 400);
  }
  assert.deepEqual(snapshot().venues, { seoul: 1, busan: 2 });
  assert.deepEqual(submit('receipts', receipt), applied);
});
