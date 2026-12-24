// AutomataLab core engine — pure, dependency-free, fully testable.
// A machine is a plain object:
// {
//   mode: 'DFA' | 'NFA',
//   alphabet: ['0', '1'],               // single-character symbols
//   states: ['q0', 'q1'],
//   initial: 'q0',
//   accepting: ['q0'],
//   transitions: { q0: { '0': ['q0'], '1': ['q1'], 'ε': [] } }
// }

export const EPSILON = 'ε';

const uniq = (arr) => [...new Set(arr)];

export function validate(machine) {
  const errors = [];
  const warnings = [];
  if (!machine || typeof machine !== 'object') {
    return { errors: ['Machine is missing.'], warnings };
  }
  const { mode, alphabet = [], states = [], initial, accepting = [], transitions = {} } = machine;

  if (mode !== 'DFA' && mode !== 'NFA') errors.push(`Mode must be DFA or NFA (got "${mode}").`);
  if (!alphabet.length) errors.push('Alphabet is empty — add at least one symbol.');
  if (uniq(alphabet).length !== alphabet.length) errors.push('Alphabet contains duplicate symbols.');
  for (const s of alphabet) {
    if ([...String(s)].length !== 1) errors.push(`Symbol "${s}" must be a single character.`);
    if (s === EPSILON) errors.push('ε is reserved for epsilon transitions and cannot be in the alphabet.');
  }
  if (!states.length) errors.push('There are no states.');
  if (uniq(states).length !== states.length) errors.push('Duplicate state names.');
  for (const s of states) if (!String(s).trim()) errors.push('A state name is empty.');
  if (!states.includes(initial)) errors.push(`Initial state "${initial}" is not one of the states.`);
  for (const s of accepting) {
    if (!states.includes(s)) errors.push(`Accepting state "${s}" is not one of the states.`);
  }
  if (!accepting.length) warnings.push('No accepting states — this machine rejects every word.');

  for (const [from, bySymbol] of Object.entries(transitions)) {
    if (!states.includes(from)) errors.push(`Transitions defined for unknown state "${from}".`);
    for (const [symbol, targets] of Object.entries(bySymbol || {})) {
      if (symbol === EPSILON) {
        if (mode === 'DFA' && targets.length) {
          errors.push(`DFA cannot have ε-transitions (${from} —ε→ ${targets.join(', ')}). Switch to NFA or convert.`);
        }
      } else if (!alphabet.includes(symbol)) {
        errors.push(`Transition ${from} —${symbol}→ uses a symbol outside the alphabet.`);
      }
      if (uniq(targets).length !== targets.length) {
        errors.push(`Duplicate targets on ${from} —${symbol}→.`);
      }
      for (const t of targets) {
        if (!states.includes(t)) errors.push(`Transition ${from} —${symbol}→ ${t} points to an unknown state.`);
      }
      if (mode === 'DFA' && targets.length > 1) {
        errors.push(`DFA must be deterministic: ${from} —${symbol}→ has ${targets.length} targets (${targets.join(', ')}).`);
      }
    }
  }

  if (mode === 'DFA') {
    const missing = [];
    for (const s of states) {
      for (const symbol of alphabet) {
        if (!(transitions[s]?.[symbol]?.length)) missing.push(`${s} —${symbol}→ ?`);
      }
    }
    if (missing.length) {
      warnings.push(`Incomplete DFA — missing ${missing.join(', ')}. Words hitting a missing transition are rejected.`);
    }
  }
  return { errors, warnings };
}

export function epsilonClosure(machine, stateSet) {
  const closure = new Set(stateSet);
  const stack = [...stateSet];
  while (stack.length) {
    const s = stack.pop();
    for (const t of machine.transitions[s]?.[EPSILON] || []) {
      if (!closure.has(t)) {
        closure.add(t);
        stack.push(t);
      }
    }
  }
  // Stable order: machine state order first.
  return machine.states.filter((s) => closure.has(s));
}

export function simulate(machine, word) {
  const { errors, warnings } = validate(machine);
  if (errors.length) return { ok: false, errors, warnings, steps: [], accepted: false };

  const symbols = [...String(word ?? '')];
  let active = epsilonClosure(machine, [machine.initial]);
  const steps = [{ index: 0, symbol: null, active: [...active], note: 'start' }];

  for (let i = 0; i < symbols.length; i++) {
    const symbol = symbols[i];
    if (!machine.alphabet.includes(symbol)) {
      return {
        ok: true, errors, warnings, steps, accepted: false,
        reason: 'illegal-symbol', at: i, symbol,
        message: `Symbol "${symbol}" at position ${i + 1} is not in the alphabet {${machine.alphabet.join(', ')}}.`,
      };
    }
    const reached = [];
    for (const s of active) reached.push(...(machine.transitions[s]?.[symbol] || []));
    const next = epsilonClosure(machine, uniq(reached));
    steps.push({ index: i + 1, symbol, from: [...active], active: next, note: next.length ? 'move' : 'dead' });
    if (!next.length) {
      return {
        ok: true, errors, warnings, steps, accepted: false,
        reason: 'dead-transition', at: i, symbol,
        message: `No transition on "${symbol}" from {${active.join(', ')}} — the machine dies at position ${i + 1}.`,
      };
    }
    active = next;
  }

  const accepted = active.some((s) => machine.accepting.includes(s));
  return {
    ok: true, errors, warnings, steps, accepted,
    reason: accepted ? 'accepted' : 'ended-non-accepting',
    finalStates: active,
    message: accepted
      ? `Accepted — ended in {${active.join(', ')}}, which includes an accepting state.`
      : `Rejected — ended in {${active.join(', ')}}, none of which is accepting.`,
  };
}

// Subset construction: NFA -> equivalent DFA. Only reachable subsets are built.
export function toDFA(machine) {
  const { errors } = validate({ ...machine, mode: 'NFA' });
  if (errors.length) throw new Error(errors.join(' '));

  const start = epsilonClosure(machine, [machine.initial]);
  const subsets = [start];
  const names = new Map([[start.join('\u0000'), 'S0']]);
  const transitions = {};
  const accepting = [];

  for (let i = 0; i < subsets.length; i++) {
    const subset = subsets[i];
    const name = names.get(subset.join('\u0000'));
    transitions[name] = {};
    if (subset.some((s) => machine.accepting.includes(s))) accepting.push(name);
    for (const symbol of machine.alphabet) {
      const reached = [];
      for (const s of subset) reached.push(...(machine.transitions[s]?.[symbol] || []));
      if (!reached.length) continue; // incomplete DFA: dead words reject
      const next = epsilonClosure(machine, uniq(reached));
      const key = next.join('\u0000');
      if (!names.has(key)) {
        names.set(key, `S${subsets.length}`);
        subsets.push(next);
      }
      transitions[name][symbol] = [names.get(key)];
    }
  }

  return {
    machine: {
      mode: 'DFA',
      alphabet: [...machine.alphabet],
      states: subsets.map((s) => names.get(s.join('\u0000'))),
      initial: 'S0',
      accepting,
      transitions,
    },
    subsets: subsets.map((s, i) => ({ name: `S${i}`, states: s })),
  };
}

export const PRESETS = [
  {
    id: 'even-ones',
    name: { en: 'Even number of 1s (DFA)', fr: 'Nombre pair de 1 (AFD)' },
    word: '101',
    machine: {
      mode: 'DFA', alphabet: ['0', '1'], states: ['even', 'odd'], initial: 'even', accepting: ['even'],
      transitions: {
        even: { '0': ['even'], '1': ['odd'] },
        odd: { '0': ['odd'], '1': ['even'] },
      },
    },
  },
  {
    id: 'ends-ab',
    name: { en: 'Ends with "ab" (NFA)', fr: 'Se termine par « ab » (AFN)' },
    word: 'baab',
    machine: {
      mode: 'NFA', alphabet: ['a', 'b'], states: ['q0', 'q1', 'q2'], initial: 'q0', accepting: ['q2'],
      transitions: {
        q0: { a: ['q0', 'q1'], b: ['q0'] },
        q1: { b: ['q2'] },
        q2: {},
      },
    },
  },
  {
    id: 'contains-101',
    name: { en: 'Contains "101" (NFA)', fr: 'Contient « 101 » (AFN)' },
    word: '01010',
    machine: {
      mode: 'NFA', alphabet: ['0', '1'], states: ['q0', 'q1', 'q2', 'q3'], initial: 'q0', accepting: ['q3'],
      transitions: {
        q0: { '0': ['q0'], '1': ['q0', 'q1'] },
        q1: { '0': ['q2'] },
        q2: { '1': ['q3'] },
        q3: { '0': ['q3'], '1': ['q3'] },
      },
    },
  },
  {
    id: 'divisible-3',
    name: { en: 'Binary divisible by 3 (DFA)', fr: 'Binaire divisible par 3 (AFD)' },
    word: '110',
    machine: {
      mode: 'DFA', alphabet: ['0', '1'], states: ['r0', 'r1', 'r2'], initial: 'r0', accepting: ['r0'],
      transitions: {
        r0: { '0': ['r0'], '1': ['r1'] },
        r1: { '0': ['r2'], '1': ['r0'] },
        r2: { '0': ['r1'], '1': ['r2'] },
      },
    },
  },
  {
    id: 'a-star-b-star',
    name: { en: 'a*b* with ε (NFA)', fr: 'a*b* avec ε (AFN)' },
    word: 'aabb',
    machine: {
      mode: 'NFA', alphabet: ['a', 'b'], states: ['q0', 'q1'], initial: 'q0', accepting: ['q0', 'q1'],
      transitions: {
        q0: { a: ['q0'], [EPSILON]: ['q1'] },
        q1: { b: ['q1'] },
      },
    },
  },
];
