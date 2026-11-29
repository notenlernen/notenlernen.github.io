import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { handleRequest } from '../backend/worker.mjs';

test('Ein Rundenzähler zählt Quittungen einmal und trennt Berliner Kalendertage', async () => {
  const db = new DatabaseSync(':memory:');
  db.exec(await readFile(new URL('../backend/schema.sql', import.meta.url), 'utf8'));
  const DB = {
    prepare(sql) {
      const statement = db.prepare(sql);
      return { bind: (...params) => ({ first: () => statement.get(...params), run: () => statement.run(...params) }) };
    },
  };
  const origin = 'https://notenlernen.github.io';
  const env = { APP_ORIGIN: origin, DB };
  const before = new Date('2026-11-29T22:59:59Z');
  const after = new Date('2026-11-29T23:00:00Z');
  const send = (options, time = before) => handleRequest(new globalThis.Request('https://counter.example/rounds', options), env, time);
  const post = (data, from = origin) => ({
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: from }, body: JSON.stringify(data),
  });
  try {
    assert.deepEqual(await (await send()).json(), { today: 0, total: 0 });
    assert.equal((await send(post({ id: 'a'.repeat(32) }))).status, 204);
    assert.equal((await send(post({ id: 'a'.repeat(32) }), after)).status, 204);
    assert.equal((await send(post({ id: 'b'.repeat(32) }), after)).status, 204);
    assert.equal((await send(post({ id: 'c'.repeat(32) }, 'https://other.example'))).status, 403);
    assert.equal((await send(post({ id: 'c'.repeat(32), score: 100 }))).status, 400);
    assert.equal((await send(post({ id: 'x'.repeat(500) }))).status, 400);
    assert.deepEqual(await (await send(undefined, after)).json(), { today: 1, total: 2 });
    assert.equal((await send({ method: 'OPTIONS', headers: { Origin: origin } })).headers.get('Access-Control-Allow-Origin'), origin);
  } finally {
    db.close();
  }
});
