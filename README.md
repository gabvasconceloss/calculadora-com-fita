# Calculadora com fita

Calculadora de mesa no navegador. Cada conta feita com `=` é impressa numa fita de papel e gravada em um banco de dados, então o histórico continua lá quando você volta.

- Front-end em HTML, CSS e JavaScript puros, sem build e sem dependências.
- Back-end em Node.js (sem pacotes externos) com SQLite, usando o módulo embutido `node:sqlite`.
- Teclado: dígitos, `,` ou `.`, `+ - * /`, `Enter` para `=`, `Backspace` para apagar, `Esc` para limpar, `%`.
- Clique numa linha da fita para reaproveitar o resultado.

## Rodar

Requer Node 22.13 ou mais novo.

```bash
npm start            # http://localhost:3000
npm test             # lógica da calculadora e API
```

Variáveis de ambiente: `PORT` (padrão 3000), `HOST` (padrão 0.0.0.0) e `DB_PATH` (padrão `data/calculadora.db`).

## API

Todas as rotas exigem o cabeçalho `X-Client-Id` (8 a 64 letras, números ou hífens). O navegador cria esse identificador sozinho e o guarda no `localStorage`; cada identificador enxerga só a própria fita.

| Método | Rota | O que faz |
| --- | --- | --- |
| GET | `/api/history` | Lista as 50 contas mais recentes |
| POST | `/api/history` | Grava `{ "expression": "2 + 3 × 4", "result": "14" }` |
| DELETE | `/api/history` | Apaga a fita |

O servidor valida o formato da conta e do resultado e guarda no máximo 200 linhas por identificador.

## Estrutura

```
public/            front-end (index.html, style.css, calc.js, app.js, storage-api.js)
server.mjs         servidor HTTP + SQLite
test/              testes com node:test
artifact/          armazenamento alternativo (banco de artifacts do Claude)
scripts/           build-artifact.mjs
```

`public/calc.js` é a lógica pura (sem DOM), usada pelo navegador e pelos testes.

## Versão publicada como artifact

`npm run build:artifact` gera `dist/artifact.html`: a mesma interface em um arquivo só, com `artifact/storage-claude.js` no lugar de `storage-api.js`. Nela, o histórico fica no banco do próprio artifact, numa lista privada de cada pessoa.

## Publicar o servidor

Qualquer host que rode Node 22.13+ serve (Render, Railway, Fly.io, VPS). Comando de início: `npm start`. Aponte `DB_PATH` para um disco persistente, senão o histórico some a cada novo deploy.
