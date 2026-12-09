/* PWA: registra o service worker e mostra o botão "Instalar app" quando o navegador permite. */
(function () {
  'use strict';

  const secure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if ('serviceWorker' in navigator && secure) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }

  const button = document.getElementById('install');
  let offer = null;

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    offer = event;
    button.hidden = false;
  });

  button.addEventListener('click', async () => {
    if (!offer) return;
    offer.prompt();
    try {
      await offer.userChoice;
    } catch (err) { /* o usuário fechou o aviso */ }
    offer = null;
    button.hidden = true;
  });

  window.addEventListener('appinstalled', () => {
    offer = null;
    button.hidden = true;
  });
})();
