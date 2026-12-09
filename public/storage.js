/* Escolhe o banco conforme config.js:
 *   storage: "idb"  IndexedDB no aparelho (padrão, para hospedagem estática)
 *   storage: "api"  servidor Node + SQLite (o server.mjs responde com esta opção) */
(function (root) {
  'use strict';

  root.CalcStorage = {
    open() {
      const mode = (root.CALC_CONFIG && root.CALC_CONFIG.storage) || 'idb';
      return mode === 'api' ? root.CalcStorageAPI.open() : root.CalcStorageIDB.open();
    },
  };
})(window);
