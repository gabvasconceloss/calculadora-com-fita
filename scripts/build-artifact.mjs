// Gera dist/artifact.html: a mesma interface em um único arquivo,
// com o armazenamento do artifact do Claude no lugar do IndexedDB/SQLite,
// e sem as partes de PWA (artifacts não permitem service worker).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

let html = read('public/index.html');

function swap(from, to) {
  if (!html.includes(from)) throw new Error('Trecho não encontrado em index.html: ' + from);
  html = html.replace(from, () => to);
}
function drop(pattern) {
  const next = html.replace(pattern, '');
  if (next === html) throw new Error('Nada para remover: ' + pattern);
  html = next;
}

const inline = (tag, code) => `<${tag}>\n${code.trim()}\n</${tag}>`;

// Fontes embutidas no CSS, em base64.
const css = read('public/style.css').replace(/url\("(fonts\/[^"]+\.woff2)"\)/g, (_, file) => {
  const data = readFileSync(join(root, 'public', file)).toString('base64');
  return `url("data:font/woff2;base64,${data}")`;
});

drop(/<link rel="(manifest|icon|apple-touch-icon|preload)"[^>]*>\n/g);
drop(/<meta name="(apple-mobile-web-app-capable|mobile-web-app-capable|apple-mobile-web-app-title)"[^>]*>\n/g);
drop(/\s*<button type="button" class="install"[^>]*>[^<]*<\/button>/);
swap('<link rel="stylesheet" href="style.css">', inline('style', css));
swap('<script src="calc.js"></script>', inline('script', read('public/calc.js')));
swap(
  '<script src="config.js"></script>\n<script src="storage-idb.js"></script>\n<script src="storage-api.js"></script>\n<script src="storage.js"></script>',
  inline('script', read('artifact/storage-claude.js'))
);
swap('<script src="app.js"></script>', inline('script', read('public/app.js')));
swap('<script src="pwa.js"></script>', '');
swap(
  '<title>Calculadora com fita</title>',
  '<title>Calculadora com fita</title>\n' +
    '<meta name="claude:search" content="Calculadora de mesa com teclado numérico, visor LCD e fita de papel. Cada conta aperta com = é impressa na fita e guardada no banco de dados, então o histórico volta na próxima visita. Visual verde-petróleo com tecla de igual âmbar; também chamada de calculadora com histórico ou adding machine.">'
);

mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist/artifact.html'), html);
console.log('dist/artifact.html gerado (' + Buffer.byteLength(html) + ' bytes)');
