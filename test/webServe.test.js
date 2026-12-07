import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server/app.js';
import { openDb } from '../server/db.js';

/* The React app (web/dist) is served at /app; the old page stays at /. */
const dist = mkdtempSync(path.join(tmpdir(), 'bp-web-'));
writeFileSync(path.join(dist, 'index.html'), '<p>WEB-OK</p>');
writeFileSync(path.join(dist, 'a.js'), 'console.log(1)');
const empty = mkdtempSync(path.join(tmpdir(), 'bp-web-empty-'));

const servers = [];
const start = async (webDist) => {
  const db = openDb(':memory:');
  const server = createApp({ db, webDist }).listen(0);
  await new Promise((r) => server.once('listening', r));
  servers.push([server, db]);
  return `http://127.0.0.1:${server.address().port}`;
};
let base, baseEmpty;
before(async () => {
  base = await start(dist);
  baseEmpty = await start(empty);
});
after(() => servers.forEach(([s, db]) => { s.close(); db.close(); }));

test('/app/ serves the built React app', async () => {
  const r = await fetch(base + '/app/');
  assert.equal(r.status, 200);
  assert.match(await r.text(), /WEB-OK/);
});

test('a client-side route under /app gets index.html', async () => {
  const r = await fetch(base + '/app/knowledge/x');
  assert.equal(r.status, 200);
  assert.match(await r.text(), /WEB-OK/);
});

test('a built asset is served; a missing asset is 404, not index.html', async () => {
  assert.equal((await fetch(base + '/app/a.js')).status, 200);
  assert.equal((await fetch(base + '/app/missing.js')).status, 404);
});

test('the old page is still served at /', async () => {
  const r = await fetch(base + '/');
  assert.equal(r.status, 200);
  assert.match(await r.text(), /BrandPilot — Marketing Intelligence/);
});

test('without a build (no index.html) /app/ is 404', async () => {
  assert.equal((await fetch(baseEmpty + '/app/')).status, 404);
});
