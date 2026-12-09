/* Armazenamento para a versão publicada como artifact do Claude.
 * Usa a capacidade `db` (banco do artifact), em uma lista privada de cada pessoa. */
(function (root) {
  'use strict';

  const LIMIT = 50;

  root.CalcStorage = {
    async open() {
      if (!root.claude || !root.claude.use) return null;
      const db = await root.claude.use('db');
      const user = await root.claude.use('user');
      if (!db || !user) return null;
      const id = await user.id();
      const col = db.collection('data/users/' + id + '/lists/history');

      const toEntry = (snap) => Object.assign({ id: snap.id }, snap.data());

      return {
        async list() {
          let snap;
          try {
            snap = await col.orderBy('createdAt', 'desc').limit(LIMIT).get();
            return snap.docs.map(toEntry);
          } catch (err) {
            // Sem índice ou ordenação: lê tudo e ordena aqui.
            snap = await col.get();
            return snap.docs.map(toEntry).sort((a, b) => b.createdAt - a.createdAt).slice(0, LIMIT);
          }
        },
        async add(entry) {
          const key = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
          const data = { expression: entry.expression, result: entry.result, createdAt: entry.createdAt || Date.now() };
          await col.doc(key).set(data);
          return Object.assign({ id: key }, data);
        },
        async clear() {
          const snap = await col.get();
          for (const d of snap.docs) await col.doc(d.id).delete();
        },
      };
    },
  };
})(window);
