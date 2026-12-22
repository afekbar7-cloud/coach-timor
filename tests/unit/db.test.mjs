import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchAll } from '../../js/db.js';

test('fetchAll pages past the 1000-row limit (2500 rows -> 3 requests)', async () => {
  const rows = Array.from({ length: 2500 }, (_, i) => ({ id: i }));
  const calls = [];
  const out = await fetchAll(async (from, to) => {
    calls.push([from, to]);
    return { data: rows.slice(from, to + 1), error: null };
  });
  assert.equal(out.length, 2500);
  assert.deepEqual(calls, [[0, 999], [1000, 1999], [2000, 2999]]);
});

test('fetchAll stops after exactly one extra empty page when the count is a multiple of the page size', async () => {
  const rows = Array.from({ length: 2000 }, (_, i) => ({ id: i }));
  let n = 0;
  const out = await fetchAll(async (from, to) => { n++; return { data: rows.slice(from, to + 1), error: null }; });
  assert.equal(out.length, 2000);
  assert.equal(n, 3);
});

test('fetchAll throws the database error', async () => {
  await assert.rejects(
    fetchAll(async () => ({ data: null, error: new Error('permission denied') })),
    /permission denied/,
  );
});
