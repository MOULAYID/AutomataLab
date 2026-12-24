import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EPSILON, PRESETS, simulate, toDFA, validate } from '../assets/automaton.js';

const preset = (id) => structuredClone(PRESETS.find((p) => p.id === id).machine);

test('DFA: even number of 1s', () => {
  const m = preset('even-ones');
  assert.equal(simulate(m, '101').accepted, true);
  assert.equal(simulate(m, '100').accepted, false);
  assert.equal(simulate(m, '0').accepted, true);
});

test('regression (2020 bug): empty word accepted iff initial closure is accepting', () => {
  assert.equal(simulate(preset('even-ones'), '').accepted, true);
  assert.equal(simulate(preset('ends-ab'), '').accepted, false);
  assert.equal(simulate(preset('a-star-b-star'), '').accepted, true);
});

test('regression (2020 bug): illegal symbol rejects instead of "staying"', () => {
  const r = simulate(preset('even-ones'), '10x1');
  assert.equal(r.accepted, false);
  assert.equal(r.reason, 'illegal-symbol');
  assert.equal(r.at, 2);
});

test('NFA: ends with ab, via guessing', () => {
  const m = preset('ends-ab');
  assert.equal(simulate(m, 'baab').accepted, true);
  assert.equal(simulate(m, 'ab').accepted, true);
  assert.equal(simulate(m, 'aba').accepted, false);
  assert.equal(simulate(m, 'b').accepted, false);
});

test('NFA: epsilon closure (a*b*)', () => {
  const m = preset('a-star-b-star');
  assert.equal(simulate(m, 'aabb').accepted, true);
  assert.equal(simulate(m, 'ba').accepted, false);
  assert.equal(simulate(m, 'b').accepted, true);
});

test('dead transition rejects with reason, trace stops there', () => {
  const m = {
    mode: 'DFA', alphabet: ['a', 'b'], states: ['q0', 'q1'], initial: 'q0', accepting: ['q1'],
    transitions: { q0: { a: ['q1'] }, q1: { a: ['q1'], b: ['q1'] } },
  };
  const r = simulate(m, 'ba');
  assert.equal(r.accepted, false);
  assert.equal(r.reason, 'dead-transition');
  assert.equal(r.steps.length, 2);
  assert.ok(validate(m).warnings.some((w) => w.includes('Incomplete DFA')));
});

test('validation catches the 2020 silent failures', () => {
  const base = preset('even-ones');
  const unknown = structuredClone(base);
  unknown.transitions.even['1'] = ['nowhere'];
  assert.ok(validate(unknown).errors.some((e) => e.includes('unknown state')));

  const nondet = structuredClone(base);
  nondet.transitions.even['1'] = ['even', 'odd'];
  assert.ok(validate(nondet).errors.some((e) => e.includes('deterministic')));

  const eps = structuredClone(base);
  eps.transitions.even[EPSILON] = ['odd'];
  assert.ok(validate(eps).errors.some((e) => e.includes('ε')));

  const noInitial = { ...structuredClone(base), initial: 'ghost' };
  assert.ok(validate(noInitial).errors.length > 0);
});

test('subset construction: converted DFA agrees with NFA on all short words', () => {
  for (const id of ['ends-ab', 'contains-101', 'a-star-b-star']) {
    const nfa = preset(id);
    const { machine: dfa, subsets } = toDFA(nfa);
    assert.equal(validate(dfa).errors.length, 0, `${id}: converted DFA must validate`);
    assert.equal(dfa.states.length, subsets.length);
    const words = [''];
    for (let len = 1; len <= 6; len++) {
      for (const w of words.filter((x) => x.length === len - 1)) {
        for (const s of nfa.alphabet) words.push(w + s);
      }
    }
    for (const w of words) {
      assert.equal(simulate(dfa, w).accepted, simulate(nfa, w).accepted, `${id} on "${w}"`);
    }
  }
});

test('trace shows the active set at every step (NFA)', () => {
  const r = simulate(preset('ends-ab'), 'ab');
  assert.deepEqual(r.steps.map((s) => s.active), [['q0'], ['q0', 'q1'], ['q0', 'q2']]);
});
