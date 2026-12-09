/* Interface: liga o visor, as teclas e a fita ao módulo Calc e ao armazenamento. */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const display = $('display');
  const exprEl = $('expr');
  const tape = $('tape');
  const empty = $('empty');
  const statusEl = $('status');
  const clearBtn = $('clear-tape');

  const TAPE_LIMIT = 50;
  const LOAD_TIMEOUT_MS = 10000;

  let state = Calc.initial();
  let entries = []; // mais recente primeiro
  let store = null;
  let pending = 0;
  let failed = false;

  const where = () => (store && store.label) || 'no banco de dados';

  function setStatus(kind, text) {
    statusEl.dataset.kind = kind;
    statusEl.textContent = text;
  }

  function withTimeout(promise, ms) {
    let timer;
    const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), ms); });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
  }

  /* ---------- Visor ---------- */
  function renderDisplay() {
    const v = Calc.view(state);
    const main = v.error ? v.main : Calc.pretty(v.main);
    display.textContent = main;
    display.dataset.size = main.length > 16 ? 'xs' : main.length > 12 ? 's' : main.length > 9 ? 'm' : 'l';
    let expr = v.error ? v.expr : Calc.pretty(v.expr);
    if (expr.length > 30) expr = '…' + expr.slice(-29);
    exprEl.textContent = expr;
  }

  /* ---------- Fita ---------- */
  function lineFor(item, fresh) {
    const li = document.createElement('li');
    if (fresh) li.className = 'print';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'line' + (item.result.startsWith('-') ? ' neg' : '');
    btn.dataset.result = item.result;
    btn.setAttribute('aria-label', `${Calc.pretty(item.expression)} é igual a ${Calc.pretty(item.result)}. Usar este resultado.`);

    const time = document.createElement('span');
    time.className = 't-time';
    time.textContent = new Date(item.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const expr = document.createElement('span');
    expr.className = 't-expr';
    expr.textContent = Calc.pretty(item.expression);
    const result = document.createElement('span');
    result.className = 't-result';
    result.textContent = Calc.pretty(item.result);

    btn.append(time, expr, result);
    li.append(btn);
    return li;
  }

  function renderTape(freshId) {
    tape.replaceChildren(...entries.map((item) => lineFor(item, item.id === freshId)));
    empty.hidden = entries.length > 0;
    clearBtn.disabled = entries.length === 0;
    if (freshId) tape.scrollTop = 0;
  }

  tape.addEventListener('click', (e) => {
    const btn = e.target.closest('button.line');
    if (!btn) return;
    if (e.detail > 0) btn.blur();
    state = Calc.recall(state, btn.dataset.result);
    renderDisplay();
  });

  /* ---------- Teclas ---------- */
  function press(key) {
    const out = Calc.press(state, key);
    state = out.state;
    renderDisplay();
    if (out.printed) print(out.printed);
  }

  $('keys').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-key]');
    if (!btn) return;
    // Depois de um clique do mouse, Enter volta a significar "=" em vez de repetir a tecla.
    if (e.detail > 0) btn.blur();
    press(btn.dataset.key);
  });

  const KEYMAP = { ',': '.', x: '*', X: '*', Enter: '=', Backspace: 'back', Escape: 'C', Delete: 'C', '%': 'pct' };
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Em um botão focado, Enter e espaço já ativam o botão.
    if (e.target.closest && e.target.closest('button') && (e.key === 'Enter' || e.key === ' ')) return;
    const key = KEYMAP[e.key] || e.key;
    if (/^[0-9.+\-*/=]$/.test(key) || ['back', 'C', 'pct'].includes(key)) {
      e.preventDefault();
      press(key);
    }
  });

  /* ---------- Banco de dados ---------- */
  async function print(printed) {
    const item = {
      id: 'local-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      expression: printed.expression,
      result: printed.result,
      createdAt: Date.now(),
    };
    entries.unshift(item);
    if (entries.length > TAPE_LIMIT) entries.length = TAPE_LIMIT;
    renderTape(item.id);
    if (!store) return;

    pending += 1;
    setStatus('saving', 'Salvando…');
    try {
      const saved = await store.add({ expression: item.expression, result: item.result, createdAt: item.createdAt });
      if (saved && saved.id) item.id = String(saved.id);
    } catch (err) {
      failed = true;
    } finally {
      pending -= 1;
    }
    if (pending === 0) {
      if (failed) setStatus('error', 'Não foi possível salvar. A conta fica só nesta página até a conexão voltar.');
      else setStatus('ok', 'Salvo ' + where());
    }
  }

  clearBtn.addEventListener('click', async () => {
    const previous = entries;
    entries = [];
    renderTape();
    if (!store) return;
    setStatus('saving', 'Limpando a fita…');
    try {
      await store.clear();
      failed = false;
      setStatus('ok', 'Fita limpa ' + where());
    } catch (err) {
      entries = previous;
      renderTape();
      setStatus('error', 'Não foi possível limpar a fita. Tente de novo.');
    }
  });

  async function init() {
    renderDisplay();
    renderTape();
    setStatus('saving', 'Carregando a fita…');

    try {
      store = await withTimeout(Promise.resolve(CalcStorage.open()), LOAD_TIMEOUT_MS);
    } catch (err) {
      store = null;
    }
    if (!store) {
      setStatus('error', 'Banco de dados indisponível. As contas não serão salvas.');
      return;
    }

    try {
      const saved = await withTimeout(store.list(), LOAD_TIMEOUT_MS);
      // Mantém o que foi calculado enquanto a lista carregava.
      const known = new Set(entries.map((e) => e.id));
      entries = entries.concat(saved.filter((e) => !known.has(String(e.id)))).slice(0, TAPE_LIMIT);
      renderTape();
      if (pending === 0) setStatus('ok', 'Salvo ' + where());
    } catch (err) {
      setStatus('error', 'Não foi possível carregar a fita salva. As novas contas ainda serão gravadas.');
    }
  }

  init();
})();
