import test from 'node:test';
import assert from 'node:assert/strict';
import Calc from '../public/calc.js';

// Aperta uma sequência de teclas e devolve o estado final e o que foi impresso.
function run(keys, start = Calc.initial()) {
  let state = start;
  let printed = null;
  for (const key of keys.split(' ')) {
    const out = Calc.press(state, key);
    state = out.state;
    if (out.printed) printed = out.printed;
  }
  return { state, printed };
}

test('multiplicação vem antes da soma', () => {
  const { printed } = run('2 + 3 * 4 =');
  assert.deepEqual(printed, { expression: '2 + 3 × 4', result: '14' });
});

test('decimais não acumulam erro de ponto flutuante', () => {
  assert.equal(run('0 . 1 + 0 . 2 =').printed.result, '0.3');
});

test('divisão por zero mostra erro e não imprime na fita', () => {
  const { state, printed } = run('1 0 / 0 =');
  assert.equal(printed, null);
  assert.equal(Calc.view(state).main, 'Erro');
  assert.equal(state.error, 'Divisão por zero');
});

test('depois do erro, um dígito começa uma conta nova', () => {
  const { state } = run('5', run('1 / 0 =').state);
  assert.equal(state.error, null);
  assert.equal(Calc.view(state).main, '5');
});

test('resultado negativo', () => {
  assert.equal(run('3 - 8 =').printed.result, '-5');
});

test('continua a conta a partir do resultado', () => {
  const first = run('5 + 5 =');
  const { printed } = run('* 2 =', first.state);
  assert.deepEqual(printed, { expression: '10 × 2', result: '20' });
});

test('digitar depois de = começa do zero', () => {
  const first = run('5 + 5 =');
  assert.equal(Calc.view(run('7', first.state).state).main, '7');
});

test('trocar o operador antes do segundo número', () => {
  assert.equal(run('6 + * 2 =').printed.result, '12');
});

test('porcentagem: 200 + 10% soma 10% de 200', () => {
  assert.equal(run('2 0 0 + 1 0 pct =').printed.result, '220');
});

test('porcentagem sozinha divide por 100', () => {
  assert.equal(Calc.view(run('5 0 pct').state).main, '0.5');
});

test('apagar último dígito e voltar para editar o número anterior', () => {
  assert.equal(Calc.view(run('1 2 3 back').state).main, '12');
  assert.equal(Calc.view(run('1 2 + back').state).main, '12');
});

test('inverter o sinal', () => {
  assert.equal(run('5 neg + 2 =').printed.result, '-3');
});

test('vírgula: só uma por número e "." inicial vira 0.', () => {
  assert.equal(Calc.view(run('. 5 .').state).main, '0.5');
});

test('limite de 12 dígitos', () => {
  const { state } = run('1 2 3 4 5 6 7 8 9 0 1 2 3 4');
  assert.equal(Calc.view(state).main, '123456789012');
});

test('= sem operação não imprime', () => {
  assert.equal(run('5 =').printed, null);
});

test('número formatado em pt-BR', () => {
  assert.equal(Calc.pretty('1234567.5'), '1.234.567,5');
  assert.equal(Calc.pretty('5.'), '5,');
  assert.equal(Calc.pretty('-1200 × 3'.replace(' × 3', '')), '-1.200');
  assert.equal(Calc.pretty('1000 + 2500.25'), '1.000 + 2.500,25');
});

test('recall coloca o valor da fita no visor', () => {
  const state = Calc.recall(run('5 + 5 =').state, '10');
  assert.equal(Calc.view(state).main, '10');
});
