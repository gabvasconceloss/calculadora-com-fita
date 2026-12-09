/* Lógica da calculadora: funções puras, sem DOM.
 * Funciona no navegador (window.Calc) e no Node (require). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Calc = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const OPS = { '+': '+', '-': '−', '*': '×', '/': '÷' };
  const MAX_DIGITS = 12;

  const isOp = (t) => t === '+' || t === '−' || t === '×' || t === '÷';
  const isDigit = (k) => k.length === 1 && k >= '0' && k <= '9';

  class CalcError extends Error {}

  function initial() {
    return { tokens: [], entry: '', done: false, result: '', expression: '', error: null };
  }

  // Arredonda para 12 dígitos significativos: 0.1 + 0.2 vira 0.3.
  function round(n) {
    return Number(n.toPrecision(12));
  }

  function fmt(n) {
    if (n === 0) return '0';
    const abs = Math.abs(n);
    if (abs >= 1e15 || abs < 1e-9) return n.toExponential(6).replace(/\.?0+e/, 'e');
    return String(n);
  }

  // Normaliza o que foi digitado: "5." vira "5", "-0" vira "0".
  function normalize(entry) {
    return fmt(Number(entry));
  }

  // Multiplicação e divisão antes de soma e subtração.
  function evaluate(tokens) {
    const terms = [Number(tokens[0])];
    const signs = [];
    for (let i = 1; i < tokens.length; i += 2) {
      const op = tokens[i];
      const n = Number(tokens[i + 1]);
      if (op === '×') terms[terms.length - 1] *= n;
      else if (op === '÷') {
        if (n === 0) throw new CalcError('Divisão por zero');
        terms[terms.length - 1] /= n;
      } else {
        signs.push(op);
        terms.push(n);
      }
    }
    return signs.reduce((acc, op, i) => (op === '+' ? acc + terms[i + 1] : acc - terms[i + 1]), terms[0]);
  }

  // Se o resultado anterior está na tela, ele vira o número em edição.
  function resume(s) {
    if (s.done) {
      s.entry = s.result;
      s.tokens = [];
      s.done = false;
      s.result = '';
      s.expression = '';
    }
  }

  function press(prev, key) {
    const unchanged = { state: prev, printed: null };
    let s = Object.assign({}, prev, { tokens: prev.tokens.slice() });

    if (key === 'C') return { state: initial(), printed: null };

    if (s.error) {
      if (isDigit(key) || key === '.') s = initial();
      else return unchanged;
    }

    if (isDigit(key) || key === '.') {
      if (s.done) s = initial();
      if (key === '.') {
        if (s.entry.includes('.')) return unchanged;
        s.entry = s.entry === '' || s.entry === '-' ? s.entry + '0.' : s.entry + '.';
      } else if (s.entry === '0') {
        s.entry = key;
      } else if (s.entry === '-0') {
        s.entry = '-' + key;
      } else {
        if (s.entry.replace(/[-.]/g, '').length >= MAX_DIGITS) return unchanged;
        s.entry += key;
      }
      return { state: s, printed: null };
    }

    if (key in OPS) {
      const op = OPS[key];
      resume(s);
      if (s.entry !== '') {
        s.tokens.push(normalize(s.entry), op);
        s.entry = '';
      } else if (s.tokens.length === 0) {
        s.tokens.push('0', op);
      } else if (isOp(s.tokens[s.tokens.length - 1])) {
        s.tokens[s.tokens.length - 1] = op;
      }
      return { state: s, printed: null };
    }

    if (key === 'neg') {
      resume(s);
      s.entry = s.entry === '' ? '-0' : s.entry[0] === '-' ? s.entry.slice(1) : '-' + s.entry;
      return { state: s, printed: null };
    }

    if (key === 'pct') {
      resume(s);
      if (s.entry === '') return unchanged;
      const v = Number(s.entry);
      const prevOp = s.tokens[s.tokens.length - 1];
      // 200 + 10% = 200 + 20. Nos demais casos, 10% = 0,1.
      const r = (prevOp === '+' || prevOp === '−') && s.tokens.length >= 2 ? (Number(s.tokens[s.tokens.length - 2]) * v) / 100 : v / 100;
      s.entry = fmt(round(r));
      return { state: s, printed: null };
    }

    if (key === 'back') {
      if (s.done) return unchanged;
      if (s.entry !== '') {
        s.entry = s.entry.slice(0, -1);
        if (s.entry === '-') s.entry = '';
      } else if (s.tokens.length && isOp(s.tokens[s.tokens.length - 1])) {
        s.tokens.pop();
        s.entry = s.tokens.pop();
      }
      return { state: s, printed: null };
    }

    if (key === '=') {
      if (s.done) return unchanged;
      const t = s.tokens.slice();
      if (s.entry !== '') t.push(normalize(s.entry));
      if (t.length && isOp(t[t.length - 1])) t.pop();
      if (t.length < 3) return unchanged;

      let r;
      try {
        r = round(evaluate(t));
        if (!Number.isFinite(r)) throw new CalcError('Número grande demais');
      } catch (e) {
        if (!(e instanceof CalcError)) throw e;
        return { state: Object.assign(initial(), { error: e.message }), printed: null };
      }
      const result = fmt(r);
      const expression = t.join(' ');
      return {
        state: { tokens: [], entry: '', done: true, result, expression, error: null },
        printed: { expression, result },
      };
    }

    return unchanged;
  }

  // Coloca um valor (por exemplo, da fita) como número em edição.
  function recall(prev, value) {
    const s = prev.done || prev.error ? initial() : Object.assign({}, prev, { tokens: prev.tokens.slice() });
    s.entry = value;
    return s;
  }

  // O que mostrar no visor: número principal e a conta em andamento.
  function view(s) {
    if (s.error) return { main: 'Erro', expr: s.error, error: true };
    if (s.done) return { main: s.result, expr: s.expression + ' =', error: false };
    const last = s.tokens.filter((t) => !isOp(t)).pop();
    return {
      main: s.entry !== '' ? s.entry : last || '0',
      expr: s.tokens.concat(s.entry !== '' ? [s.entry] : []).join(' '),
      error: false,
    };
  }

  // Formato brasileiro: 1.234,5. Aceita um texto com vários números.
  function pretty(text) {
    return String(text).replace(/-?\d+(?:\.\d*)?(?:e[+-]?\d+)?/g, (m) => {
      const [, sign, int, frac = '', exp = ''] = m.match(/^(-?)(\d+)(\.\d*)?(e[+-]?\d+)?$/);
      return sign + int.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + frac.replace('.', ',') + exp;
    });
  }

  return { initial, press, recall, view, pretty, evaluate, fmt, MAX_DIGITS };
});
