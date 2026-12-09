/* Armazenamento via API HTTP (server.mjs + SQLite).
 * Cada navegador recebe um identificador anônimo, então cada pessoa vê só a própria fita. */
(function (root) {
  'use strict';

  function randomId() {
    if (root.crypto && root.crypto.randomUUID) return root.crypto.randomUUID();
    return 'c' + Math.random().toString(36).slice(2) + Date.now().toString(36);
  }

  let memoryId = null;
  function clientId() {
    try {
      let id = root.localStorage.getItem('calculadora-client-id');
      if (!id) {
        id = randomId();
        root.localStorage.setItem('calculadora-client-id', id);
      }
      return id;
    } catch (err) {
      memoryId = memoryId || randomId();
      return memoryId;
    }
  }

  async function request(method, body) {
    const res = await fetch('/api/history', {
      method,
      headers: { 'Content-Type': 'application/json', 'X-Client-Id': clientId() },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.status === 204 ? null : res.json();
  }

  root.CalcStorageAPI = {
    async open() {
      return {
        label: 'no servidor',
        list: () => request('GET'),
        add: (entry) => request('POST', { expression: entry.expression, result: entry.result }),
        clear: () => request('DELETE'),
      };
    },
  };
})(window);
