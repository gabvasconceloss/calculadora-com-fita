/* Armazenamento no próprio aparelho, com IndexedDB.
 * É o banco do PWA: funciona offline e em qualquer hospedagem estática gratuita. */
(function (root) {
  'use strict';

  const DB_NAME = 'calculadora';
  const STORE = 'history';
  const LIST_LIMIT = 50;
  const KEEP = 200;

  function openDb() {
    return new Promise((resolve, reject) => {
      if (!root.indexedDB) return reject(new Error('IndexedDB indisponível'));
      const req = root.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const store = req.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
        store.createIndex('createdAt', 'createdAt');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('Banco bloqueado por outra aba'));
    });
  }

  const toEntry = (row) => ({ id: String(row.id), expression: row.expression, result: row.result, createdAt: row.createdAt });

  root.CalcStorageIDB = {
    async open() {
      let db;
      try {
        db = await openDb();
      } catch (err) {
        return null;
      }
      db.onversionchange = () => db.close();
      // Pede ao navegador para não apagar o banco quando faltar espaço. Falhar aqui não atrapalha.
      try {
        if (root.navigator && root.navigator.storage && root.navigator.storage.persist) root.navigator.storage.persist();
      } catch (err) { /* ignora */ }

      return {
        label: 'neste aparelho',

        list() {
          return new Promise((resolve, reject) => {
            const out = [];
            const tx = db.transaction(STORE, 'readonly');
            const cursor = tx.objectStore(STORE).index('createdAt').openCursor(null, 'prev');
            cursor.onsuccess = () => {
              const c = cursor.result;
              if (c && out.length < LIST_LIMIT) {
                out.push(toEntry(c.value));
                c.continue();
              } else {
                resolve(out);
              }
            };
            cursor.onerror = () => reject(cursor.error);
          });
        },

        add(entry) {
          return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE, 'readwrite');
            const store = tx.objectStore(STORE);
            const data = { expression: entry.expression, result: entry.result, createdAt: entry.createdAt || Date.now() };
            let id;
            const put = store.add(data);
            put.onsuccess = () => {
              id = put.result;
              // Mantém só as KEEP linhas mais recentes.
              const count = store.count();
              count.onsuccess = () => {
                let extra = count.result - KEEP;
                if (extra <= 0) return;
                const oldest = store.index('createdAt').openCursor();
                oldest.onsuccess = () => {
                  const c = oldest.result;
                  if (c && extra > 0) {
                    c.delete();
                    extra -= 1;
                    c.continue();
                  }
                };
              };
            };
            tx.oncomplete = () => resolve(Object.assign({ id: String(id) }, data));
            tx.onerror = () => reject(tx.error);
            tx.onabort = () => reject(tx.error || new Error('Gravação cancelada'));
          });
        },

        clear() {
          return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE, 'readwrite');
            tx.objectStore(STORE).clear();
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
            tx.onabort = () => reject(tx.error || new Error('Limpeza cancelada'));
          });
        },
      };
    },
  };
})(window);
