import test from 'node:test';
import assert from 'node:assert/strict';
import { buildServer, openDatabase } from '../server.mjs';

async function start() {
  const server = buildServer({ db: openDatabase(':memory:') });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = (path, { client = 'cliente-teste-1', ...opts } = {}) =>
    fetch(base + path, {
      ...opts,
      headers: { 'Content-Type': 'application/json', ...(client ? { 'X-Client-Id': client } : {}) },
    });
  return { server, call, base };
}

test('salva, lista (mais recente primeiro) e limpa o histórico', async () => {
  const { server, call } = await start();
  try {
    for (const [expression, result] of [['1 + 1', '2'], ['3 × 3', '9']]) {
      const res = await call('/api/history', { method: 'POST', body: JSON.stringify({ expression, result }) });
      assert.equal(res.status, 201);
    }
    const list = await (await call('/api/history')).json();
    assert.deepEqual(list.map((e) => e.result), ['9', '2']);
    assert.equal(typeof list[0].createdAt, 'number');

    assert.equal((await call('/api/history', { method: 'DELETE' })).status, 204);
    assert.deepEqual(await (await call('/api/history')).json(), []);
  } finally {
    server.close();
  }
});

test('cada cliente vê só o próprio histórico', async () => {
  const { server, call } = await start();
  try {
    await call('/api/history', { method: 'POST', body: JSON.stringify({ expression: '1 + 1', result: '2' }) });
    const other = await (await call('/api/history', { client: 'cliente-teste-2' })).json();
    assert.deepEqual(other, []);
  } finally {
    server.close();
  }
});

test('rejeita dados inválidos e cliente ausente', async () => {
  const { server, call } = await start();
  try {
    const bad = (body) => call('/api/history', { method: 'POST', body: JSON.stringify(body) });
    assert.equal((await bad({ expression: '<script>', result: '2' })).status, 400);
    assert.equal((await bad({ expression: '1 + 1', result: 'abc' })).status, 400);
    assert.equal((await bad({})).status, 400);
    assert.equal((await call('/api/history', { client: null })).status, 400);
    assert.equal((await call('/api/history', { method: 'POST', body: 'não é json' })).status, 400);
    assert.equal((await call('/api/history', { method: 'PUT' })).status, 405);
  } finally {
    server.close();
  }
});

test('serve a página e bloqueia caminhos fora de public', async () => {
  const { server, base } = await start();
  try {
    const home = await fetch(base + '/');
    assert.equal(home.status, 200);
    assert.match(await home.text(), /Calculadora/);
    assert.equal((await fetch(base + '/server.mjs')).status, 404);
    assert.equal((await fetch(base + '/%2e%2e/package.json')).status, 404);
    assert.equal((await fetch(base + '/nao-existe.js')).status, 404);
  } finally {
    server.close();
  }
});

test('o servidor força o armazenamento "api" e a hospedagem estática usa "idb"', async () => {
  const { server, base } = await start();
  try {
    const fromServer = await (await fetch(base + '/config.js')).text();
    assert.match(fromServer, /storage: "api"/);
  } finally {
    server.close();
  }
  const { readFile } = await import('node:fs/promises');
  const fromDisk = await readFile(new URL('../public/config.js', import.meta.url), 'utf8');
  assert.match(fromDisk, /storage: 'idb'/);
});
