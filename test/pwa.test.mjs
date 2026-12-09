import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';

const pub = (p) => new URL('../public/' + p, import.meta.url);

test('manifest tem o necessário para instalar e todos os ícones existem', async () => {
  const m = JSON.parse(await readFile(pub('manifest.webmanifest'), 'utf8'));
  assert.ok(m.name && m.short_name && m.start_url && m.scope);
  assert.equal(m.display, 'standalone');
  const sizes = m.icons.filter((i) => i.type === 'image/png').map((i) => i.sizes);
  assert.ok(sizes.includes('192x192') && sizes.includes('512x512'));
  assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
  for (const icon of m.icons) await access(pub(icon.src));
});

test('todo arquivo da lista do service worker existe e o index carrega os scripts certos', async () => {
  const sw = await readFile(pub('sw.js'), 'utf8');
  const list = [...sw.match(/const SHELL = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(list.length > 10);
  for (const file of list) if (file !== './') await access(pub(file));

  const html = await readFile(pub('index.html'), 'utf8');
  for (const src of html.matchAll(/<script src="([^"]+)"/g)) assert.ok(list.includes(src[1]), src[1] + ' fora do cache');
});
