// Gera dist/artifact.html: a mesma interface em um único arquivo,
// trocando o armazenamento HTTP/SQLite pelo banco do artifact do Claude.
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

const inline = (tag, code) => `<${tag}>\n${code.trim()}\n</${tag}>`;

swap('<link rel="stylesheet" href="style.css">', inline('style', read('public/style.css')));
swap('<script src="calc.js"></script>', inline('script', read('public/calc.js')));
swap('<script src="storage-api.js"></script>', inline('script', read('artifact/storage-claude.js')));
swap('<script src="app.js"></script>', inline('script', read('public/app.js')));
swap(
  '<title>Calculadora com fita</title>',
  '<title>Calculadora com fita</title>\n' +
    '<meta name="claude:search" content="Calculadora de mesa com teclado numérico, visor LCD e fita de papel. Cada conta aperta com = é impressa na fita e guardada no banco de dados, então o histórico volta na próxima visita. Visual verde-petróleo com tecla de igual âmbar; também chamada de calculadora com histórico ou adding machine.">'
);

mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist/artifact.html'), html);
console.log('dist/artifact.html gerado (' + Buffer.byteLength(html) + ' bytes)');
