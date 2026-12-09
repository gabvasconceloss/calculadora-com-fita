// Servidor HTTP sem dependências: arquivos estáticos + API de histórico em SQLite.
// Requer Node 22.13 ou mais novo (módulo embutido node:sqlite).
import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const CLIENT_RE = /^[A-Za-z0-9-]{8,64}$/;
const EXPRESSION_RE = /^[0-9.e+\-−×÷ ]{1,120}$/u;
const RESULT_RE = /^-?[0-9]+(\.[0-9]+)?(e[+-][0-9]+)?$/;
const LIST_LIMIT = 50;
const KEEP_PER_CLIENT = 200;
const MAX_BODY_BYTES = 2048;

export function openDatabase(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS history (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id  TEXT    NOT NULL,
      expression TEXT    NOT NULL,
      result     TEXT    NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_history_client ON history (client_id, id DESC);
  `);
  return db;
}

function send(res, status, body, headers = {}) {
  const isJson = body !== null && typeof body === 'object' && !Buffer.isBuffer(body);
  res.writeHead(status, {
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
    ...(isJson ? { 'Content-Type': 'application/json; charset=utf-8' } : {}),
    ...headers,
  });
  res.end(body === null ? undefined : isJson ? JSON.stringify(body) : body);
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw Object.assign(new Error('Corpo grande demais'), { status: 413 });
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Object.assign(new Error('JSON inválido'), { status: 400 });
  }
}

const toEntry = (row) => ({
  id: String(row.id),
  expression: row.expression,
  result: row.result,
  createdAt: row.created_at,
});

export function buildServer({ db, publicDir = join(here, 'public') }) {
  const list = db.prepare('SELECT * FROM history WHERE client_id = ? ORDER BY id DESC LIMIT ?');
  const insert = db.prepare('INSERT INTO history (client_id, expression, result, created_at) VALUES (?, ?, ?, ?)');
  const prune = db.prepare(
    'DELETE FROM history WHERE client_id = ? AND id NOT IN (SELECT id FROM history WHERE client_id = ? ORDER BY id DESC LIMIT ?)'
  );
  const clear = db.prepare('DELETE FROM history WHERE client_id = ?');
  const root = resolve(publicDir);

  async function api(req, res) {
    const clientId = req.headers['x-client-id'];
    if (typeof clientId !== 'string' || !CLIENT_RE.test(clientId)) {
      return send(res, 400, { error: 'Cabeçalho X-Client-Id ausente ou inválido.' });
    }

    if (req.method === 'GET') {
      return send(res, 200, list.all(clientId, LIST_LIMIT).map(toEntry));
    }
    if (req.method === 'POST') {
      const body = await readJson(req);
      const { expression, result } = body ?? {};
      if (typeof expression !== 'string' || !EXPRESSION_RE.test(expression)) {
        return send(res, 400, { error: 'Conta inválida.' });
      }
      if (typeof result !== 'string' || result.length > 32 || !RESULT_RE.test(result)) {
        return send(res, 400, { error: 'Resultado inválido.' });
      }
      const info = insert.run(clientId, expression, result, Date.now());
      prune.run(clientId, clientId, KEEP_PER_CLIENT);
      const row = db.prepare('SELECT * FROM history WHERE id = ?').get(info.lastInsertRowid);
      return send(res, 201, toEntry(row));
    }
    if (req.method === 'DELETE') {
      clear.run(clientId);
      return send(res, 204, null);
    }
    return send(res, 405, { error: 'Método não permitido.' }, { Allow: 'GET, POST, DELETE' });
  }

  async function staticFile(req, res, pathname) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return send(res, 405, 'Método não permitido', { Allow: 'GET, HEAD' });
    }
    let rel;
    try {
      rel = decodeURIComponent(pathname === '/' ? '/index.html' : pathname);
    } catch {
      return send(res, 400, 'Endereço inválido');
    }
    const file = resolve(root, '.' + rel);
    if (file !== root && !file.startsWith(root + sep)) return send(res, 404, 'Não encontrado');
    try {
      const data = await readFile(file);
      return send(res, 200, req.method === 'HEAD' ? null : data, {
        'Content-Type': MIME[extname(file)] ?? 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
    } catch {
      return send(res, 404, 'Não encontrado');
    }
  }

  return createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url, 'http://localhost');
      if (pathname === '/api/history') return await api(req, res);
      // Com este servidor, o front-end grava no SQLite em vez do IndexedDB.
      if (pathname === '/config.js') {
        return send(res, 200, 'window.CALC_CONFIG = { storage: "api" };\n', {
          'Content-Type': MIME['.js'],
          'Cache-Control': 'no-cache',
        });
      }
      return await staticFile(req, res, pathname);
    } catch (err) {
      const status = err.status ?? 500;
      if (status === 500) console.error(err);
      if (!res.headersSent) send(res, status, { error: status === 500 ? 'Erro interno.' : err.message });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST || '0.0.0.0';
  const db = openDatabase(process.env.DB_PATH || join(here, 'data', 'calculadora.db'));
  buildServer({ db }).listen(port, host, () => console.log(`Calculadora em http://localhost:${port}`));
}
