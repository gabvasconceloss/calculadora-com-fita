# Calculadora com fita

Calculadora de mesa no navegador, instalável como app (PWA) e com funcionamento offline. Cada conta feita com `=` é impressa numa fita de papel e gravada em um banco de dados, então o histórico continua lá quando você volta.

- Front-end em HTML, CSS e JavaScript puros, sem build e sem dependências.
- Banco: **IndexedDB** no próprio aparelho (padrão) ou **SQLite** num servidor Node (opcional).
- PWA: manifest, service worker, ícones (incluindo maskable) e botão "Instalar app".
- Teclado: dígitos, `,` ou `.`, `+ - * /`, `Enter` para `=`, `Backspace` para apagar, `Esc` para limpar, `%`.
- Clique numa linha da fita para reaproveitar o resultado.

## Hospedagem gratuita (GitHub Pages)

A pasta `public/` é um site 100% estático, então qualquer hospedagem gratuita serve. O caminho mais curto:

1. Crie um repositório no GitHub e envie este projeto para a branch `main`.
2. No repositório, abra **Settings > Pages** e em **Source** escolha **GitHub Actions**.
3. Pronto: a cada push em `main`, o workflow `.github/workflows/pages.yml` roda os testes e publica `public/`. O endereço sai em `https://SEU-USUARIO.github.io/NOME-DO-REPO/`.

Outras opções sem servidor, todas gratuitas:

- **Cloudflare Pages** ou **Netlify**: aponte para o repositório com diretório de publicação `public` e sem comando de build, ou arraste a pasta `public` na tela de deploy manual.
- **Vercel**: importe o repositório e defina `public` como Output Directory.

O app usa caminhos relativos, então funciona na raiz do domínio e em subpasta (como o `/NOME-DO-REPO/` do GitHub Pages). O service worker só funciona em HTTPS, que essas hospedagens já entregam.

### Instalar e usar offline

Abra o endereço no Chrome, Edge ou Safari e use **Instalar app** (botão no topo da página, ou menu do navegador; no iPhone, Compartilhar > Adicionar à Tela de Início). Depois da primeira visita o app abre sem internet.

Uma versão nova do site aparece na abertura seguinte à publicação (o service worker atualiza o cache em segundo plano). Se mudar a lista `SHELL` em `public/sw.js`, troque `VERSION`.

### Sobre o banco no aparelho

O IndexedDB guarda a fita no navegador de cada pessoa: não sincroniza entre aparelhos, e limpar os dados do site apaga o histórico. Guarda as 200 contas mais recentes e mostra as 50 últimas.

## Rodar localmente

Requer Node 22.13 ou mais novo.

```bash
npm start     # http://localhost:3000, com SQLite no servidor
npm test      # lógica, API e arquivos do PWA
```

O servidor responde a `/config.js` com `storage: "api"`, e o mesmo front-end passa a gravar em SQLite em vez do IndexedDB. Variáveis de ambiente: `PORT` (padrão 3000), `HOST` (padrão 0.0.0.0) e `DB_PATH` (padrão `data/calculadora.db`). Para testar só o modo estático, sirva a pasta `public` com qualquer servidor de arquivos, por exemplo `python3 -m http.server -d public`.

### API (modo com servidor)

Todas as rotas exigem o cabeçalho `X-Client-Id` (8 a 64 letras, números ou hífens). O navegador cria esse identificador sozinho e o guarda no `localStorage`; cada identificador enxerga só a própria fita.

| Método | Rota | O que faz |
| --- | --- | --- |
| GET | `/api/history` | Lista as 50 contas mais recentes |
| POST | `/api/history` | Grava `{ "expression": "2 + 3 × 4", "result": "14" }` |
| DELETE | `/api/history` | Apaga a fita |

## Estrutura

```
public/                site estático (é o que vai para a hospedagem)
  index.html, style.css, app.js, calc.js
  config.js            escolhe o banco: "idb" (padrão) ou "api"
  storage*.js          IndexedDB, cliente da API e seletor
  manifest.webmanifest, sw.js, pwa.js, icons/, fonts/
server.mjs             servidor opcional: arquivos estáticos + SQLite
test/                  testes com node:test
artifact/, scripts/    versão para artifact do Claude e geração dos ícones
icons-src/             SVG de origem do ícone maskable
.github/workflows/     deploy no GitHub Pages
```

`public/calc.js` é a lógica pura (sem DOM), usada pelo navegador e pelos testes.

## Ícones e fontes

Os PNGs de `public/icons/` são gerados dos SVGs com `python3 scripts/make-icons.py` (precisa de `playwright`). As fontes Chivo Mono e Familjen Grotesk estão em `public/fonts/`, sob a licença SIL OFL (cópias em `LICENSE-*.txt`).

## Versão para artifact do Claude

`npm run build:artifact` gera `dist/artifact.html`: a mesma interface em um arquivo só, com o banco do próprio artifact e sem as partes de PWA (artifacts não aceitam service worker).
