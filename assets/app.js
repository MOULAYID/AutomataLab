import { EPSILON, PRESETS, simulate, toDFA, validate } from './automaton.js';

const I18N = {
  en: {
    tagline: 'Build a DFA or NFA, watch it read a word, step by step.',
    preset: 'Preset', convert: 'Convert NFA → DFA', share: 'Copy share link',
    export: 'Export JSON', import: 'Import JSON', editor: '1 · Define the machine',
    alphabet: 'Alphabet (symbols, comma-separated)', states: 'States',
    addState: '+ Add state', initial: 'Initial', accepting: 'Accepting',
    transitions: 'Transition table', diagram: '2 · Diagram',
    legendInitial: 'arrow = initial', legendAccepting: 'double circle = accepting',
    legendActive: 'highlighted = active now', simulate: '3 · Test a word',
    step: 'Step →', play: '▶ Play', pause: '⏸ Pause', reset: 'Reset',
    learnTitle: 'DFA vs NFA — the 30-second version',
    learnDfa: '— from any state, each symbol leads to exactly one next state. One path, no guessing, like following road signs.',
    learnNfa: '— a symbol can lead to several states (or none), and ε-moves need no symbol at all. The word is accepted if at least one path ends accepting.',
    learnSameTitle: 'Same power.',
    learnSame: 'Every NFA converts to an equivalent DFA (subset construction) — try the Convert button on an NFA preset and test the same words.',
    footer: 'AutomataLab — a 2026 web rebuild of a 2020 JavaFX class project.',
    footerLegacy: 'Original code',
    hintDfa: 'One target state per cell. Leave empty for “no transition” (words hitting it are rejected).',
    hintNfa: 'Targets comma-separated, e.g. q0, q1. The ε column moves without reading a symbol.',
    valid: 'Machine is valid.', start: 'start', after: 'after reading',
    active: 'active', copied: 'Share link copied ✓',
    converted: (n, map) => `Converted by subset construction: ${n} DFA states. ${map}`,
    emptyWord: 'ε (empty word)',
  },
  fr: {
    tagline: 'Construisez un AFD ou un AFN, regardez-le lire un mot, pas à pas.',
    preset: 'Exemple', convert: 'Convertir AFN → AFD', share: 'Copier le lien de partage',
    export: 'Exporter JSON', import: 'Importer JSON', editor: '1 · Définir la machine',
    alphabet: 'Alphabet (symboles, séparés par des virgules)', states: 'États',
    addState: '+ Ajouter un état', initial: 'Initial', accepting: 'Acceptant',
    transitions: 'Table de transition', diagram: '2 · Diagramme',
    legendInitial: 'flèche = initial', legendAccepting: 'double cercle = acceptant',
    legendActive: 'surligné = actif maintenant', simulate: '3 · Tester un mot',
    step: 'Pas →', play: '▶ Lire', pause: '⏸ Pause', reset: 'Réinitialiser',
    learnTitle: 'AFD vs AFN — en 30 secondes',
    learnDfa: '— depuis chaque état, chaque symbole mène à exactement un état suivant. Un seul chemin, aucun choix, comme suivre des panneaux.',
    learnNfa: '— un symbole peut mener à plusieurs états (ou aucun), et les transitions ε ne lisent aucun symbole. Le mot est accepté si au moins un chemin finit sur un état acceptant.',
    learnSameTitle: 'Même puissance.',
    learnSame: 'Tout AFN se convertit en AFD équivalent (construction par sous-ensembles) — essayez le bouton Convertir sur un exemple AFN.',
    footer: 'AutomataLab — reconstruction web 2026 d’un projet JavaFX de 2020.',
    footerLegacy: 'Code original',
    hintDfa: 'Un seul état cible par case. Laissez vide pour « pas de transition » (les mots qui y arrivent sont rejetés).',
    hintNfa: 'Cibles séparées par des virgules, ex. q0, q1. La colonne ε avance sans lire de symbole.',
    valid: 'La machine est valide.', start: 'départ', after: 'après lecture de',
    active: 'actif', copied: 'Lien de partage copié ✓',
    converted: (n, map) => `Converti par construction par sous-ensembles : ${n} états AFD. ${map}`,
    emptyWord: 'ε (mot vide)',
  },
};

let lang = 'en';
let machine = structuredClone(PRESETS[0].machine);
let word = PRESETS[0].word;
let result = null;
let stepIdx = 0;
let timer = null;

const $ = (id) => document.getElementById(id);
const t = () => I18N[lang];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function loadFromHash() {
  const m = location.hash.match(/#m=([A-Za-z0-9+/=_-]+)/);
  if (!m) return false;
  try {
    const parsed = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')))));
    if (parsed.machine && !validate(parsed.machine).errors.length) {
      machine = parsed.machine;
      word = parsed.word || '';
      return true;
    }
  } catch { /* ignore bad links */ }
  return false;
}

function renderStatic() {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n;
    if (typeof t()[key] === 'string') el.textContent = t()[key];
  });
  $('lang-btn').textContent = lang === 'en' ? 'FR' : 'EN';
  const sel = $('preset-select');
  const current = sel.value;
  sel.innerHTML = '';
  for (const p of PRESETS) {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.name[lang];
    sel.append(opt);
  }
  const custom = document.createElement('option');
  custom.value = 'custom';
  custom.textContent = lang === 'fr' ? 'Personnalisé' : 'Custom';
  sel.append(custom);
  sel.value = [...sel.options].some((o) => o.value === current) ? current : PRESETS[0].id;
}

function markCustom() { $('preset-select').value = 'custom'; }

function renderEditor() {
  $('mode-dfa').classList.toggle('on', machine.mode === 'DFA');
  $('mode-nfa').classList.toggle('on', machine.mode === 'NFA');
  $('convert-btn').disabled = machine.mode !== 'NFA';
  $('alphabet-input').value = machine.alphabet.join(', ');
  $('table-hint').textContent = machine.mode === 'DFA' ? t().hintDfa : t().hintNfa;

  const list = $('states-list');
  list.innerHTML = '';
  for (const state of machine.states) {
    const row = document.createElement('div');
    row.className = 'state-row';
    const name = document.createElement('input');
    name.type = 'text'; name.value = state; name.spellcheck = false;
    name.setAttribute('aria-label', 'State name');
    name.addEventListener('change', () => renameState(state, name.value.trim()));
    const initWrap = document.createElement('label');
    initWrap.className = 'center';
    const init = document.createElement('input');
    init.type = 'radio'; init.name = 'initial'; init.checked = machine.initial === state;
    init.addEventListener('change', () => { machine.initial = state; changed(); });
    initWrap.append(init);
    const accWrap = document.createElement('label');
    accWrap.className = 'center';
    const acc = document.createElement('input');
    acc.type = 'checkbox'; acc.checked = machine.accepting.includes(state);
    acc.addEventListener('change', () => {
      machine.accepting = acc.checked
        ? [...machine.accepting, state]
        : machine.accepting.filter((s) => s !== state);
      changed();
    });
    accWrap.append(acc);
    const del = document.createElement('button');
    del.type = 'button'; del.textContent = '✕'; del.title = 'Delete state';
    del.disabled = machine.states.length <= 1;
    del.addEventListener('click', () => deleteState(state));
    row.append(name, initWrap, accWrap, del);
    list.append(row);
  }

  const symbols = machine.mode === 'NFA' ? [...machine.alphabet, EPSILON] : machine.alphabet;
  const table = $('transition-table');
  table.innerHTML = '';
  const head = document.createElement('tr');
  head.innerHTML = `<th>δ</th>${symbols.map((s) => `<th>${esc(s)}</th>`).join('')}`;
  table.append(head);
  for (const state of machine.states) {
    const tr = document.createElement('tr');
    const td0 = document.createElement('td');
    td0.className = 'state-cell';
    td0.textContent = `${machine.initial === state ? '→ ' : ''}${machine.accepting.includes(state) ? '* ' : ''}${state}`;
    tr.append(td0);
    for (const symbol of symbols) {
      const td = document.createElement('td');
      const input = document.createElement('input');
      input.type = 'text'; input.spellcheck = false;
      input.value = (machine.transitions[state]?.[symbol] || []).join(', ');
      input.placeholder = '—';
      input.setAttribute('aria-label', `Transition from ${state} on ${symbol}`);
      input.addEventListener('change', () => {
        const targets = input.value.split(/[,\s]+/).map((x) => x.trim()).filter(Boolean);
        machine.transitions[state] = machine.transitions[state] || {};
        if (targets.length) machine.transitions[state][symbol] = targets;
        else delete machine.transitions[state][symbol];
        changed();
      });
      td.append(input);
      tr.append(td);
    }
    table.append(tr);
  }

  const { errors, warnings } = validate(machine);
  const box = $('validation');
  box.innerHTML = '';
  for (const e of errors) box.innerHTML += `<p class="msg error">✕ ${esc(e)}</p>`;
  for (const w of warnings) box.innerHTML += `<p class="msg warning">⚠ ${esc(w)}</p>`;
  if (!errors.length && !warnings.length) box.innerHTML = `<p class="msg ok">✓ ${esc(t().valid)}</p>`;
}

function positions() {
  const n = machine.states.length;
  const cx = 320, cy = 210;
  if (n === 1) return { [machine.states[0]]: [cx, cy] };
  const rx = n === 2 ? 150 : 235, ry = n === 2 ? 0 : 145;
  const pos = {};
  machine.states.forEach((s, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    pos[s] = [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  });
  return pos;
}

function renderGraph() {
  const svg = $('graph');
  const pos = positions();
  const R = 30;
  const active = result?.steps[stepIdx]?.active || [];
  const step = result?.steps[stepIdx];

  // Group labels per (from,to)
  const edges = new Map();
  for (const [from, bySymbol] of Object.entries(machine.transitions)) {
    if (!pos[from]) continue;
    for (const [symbol, targets] of Object.entries(bySymbol || {})) {
      for (const to of targets) {
        if (!pos[to]) continue;
        const key = `${from}\u0000${to}`;
        if (!edges.has(key)) edges.set(key, { from, to, labels: [] });
        edges.get(key).labels.push(symbol);
      }
    }
  }

  let html = `<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker></defs>`;

  for (const e of edges.values()) {
    const isActive = stepIdx > 0 && step && (
      (step.from?.includes(e.from) && active.includes(e.to) && e.labels.includes(step.symbol)) ||
      (e.labels.includes(EPSILON) && active.includes(e.from) && active.includes(e.to))
    );
    const [x1, y1] = pos[e.from];
    const [x2, y2] = pos[e.to];
    let d, lx, ly;
    if (e.from === e.to) {
      d = `M ${x1 - 14} ${y1 - R + 4} C ${x1 - 42} ${y1 - R - 46}, ${x1 + 42} ${y1 - R - 46}, ${x1 + 14} ${y1 - R + 4}`;
      lx = x1; ly = y1 - R - 40;
    } else {
      const dx = x2 - x1, dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len, uy = dy / len;
      const bend = edges.has(`${e.to}\u0000${e.from}`) ? 34 : 0;
      const mx = (x1 + x2) / 2 - uy * bend, my = (y1 + y2) / 2 + ux * bend;
      const sx = x1 + ux * R, sy = y1 + uy * R;
      const ex = x2 - ux * (R + 4), ey = y2 - uy * (R + 4);
      d = bend ? `M ${sx} ${sy} Q ${mx} ${my} ${ex} ${ey}` : `M ${sx} ${sy} L ${ex} ${ey}`;
      lx = bend ? mx : (x1 + x2) / 2 - uy * 14;
      ly = bend ? my : (y1 + y2) / 2 + ux * 14;
    }
    html += `<g class="edge${isActive ? ' active' : ''}"><path d="${d}" marker-end="url(#arrow)"/><text x="${lx}" y="${ly}">${esc(e.labels.join(', '))}</text></g>`;
  }

  if (pos[machine.initial]) {
    const [x, y] = pos[machine.initial];
    html += `<path class="initial-arrow" d="M ${x - R - 46} ${y} L ${x - R - 5} ${y}" marker-end="url(#arrow)"/>`;
  }
  for (const s of machine.states) {
    const [x, y] = pos[s];
    html += `<g class="node${active.includes(s) ? ' active' : ''}">
      <circle class="main" cx="${x}" cy="${y}" r="${R}"/>
      ${machine.accepting.includes(s) ? `<circle class="inner" cx="${x}" cy="${y}" r="${R - 7}"/>` : ''}
      <text x="${x}" y="${y}">${esc(s)}</text></g>`;
  }
  svg.innerHTML = html;
}

function renderSim() {
  result = simulate(machine, word);
  stepIdx = Math.min(stepIdx, Math.max(0, result.steps.length - 1));
  const finished = result.steps.length > 0 && stepIdx === result.steps.length - 1;
  const symbols = [...word];

  const chips = $('word-chips');
  chips.innerHTML = symbols.length
    ? symbols.map((s, i) => {
        let cls = 'chip';
        if (finished && result.at === i && !result.accepted) cls += ' bad';
        else if (i < stepIdx) cls += ' done';
        else if (i === stepIdx && !finished) cls += ' current';
        else if (finished && result.accepted) cls += ' done';
        return `<span class="${cls}">${esc(s)}</span>`;
      }).join('')
    : `<span class="chip done">ε</span>`;

  const verdict = $('verdict');
  if (!result.ok) {
    verdict.textContent = '✕ ' + result.errors[0];
    verdict.className = 'rejected';
  } else if (finished) {
    verdict.textContent = (result.accepted ? '✓ ' : '✕ ') + result.message;
    verdict.className = result.accepted ? 'accepted' : 'rejected';
  } else {
    verdict.textContent = '';
    verdict.className = '';
  }

  $('trace').innerHTML = result.steps.slice(0, stepIdx + 1).map((s, i) => {
    const label = s.symbol === null
      ? `${t().start}`
      : `${t().after} “${esc(s.symbol)}”`;
    return `<li class="${i === stepIdx ? 'current' : ''}">${label} → ${t().active}: {${esc(s.active.join(', ') || '∅')}}</li>`;
  }).join('');

  $('step-btn').disabled = !result.ok || finished;
  $('play-btn').disabled = !result.ok || (finished && !timer);
  $('play-btn').textContent = timer ? t().pause : t().play;
  renderGraph();
}

function changed() {
  markCustom();
  stopPlay();
  stepIdx = 0;
  renderEditor();
  renderSim();
}

function renameState(oldName, newName) {
  if (!newName || newName === oldName) { renderEditor(); return; }
  if (machine.states.includes(newName)) { renderEditor(); return; }
  machine.states = machine.states.map((s) => (s === oldName ? newName : s));
  if (machine.initial === oldName) machine.initial = newName;
  machine.accepting = machine.accepting.map((s) => (s === oldName ? newName : s));
  const next = {};
  for (const [from, bySymbol] of Object.entries(machine.transitions)) {
    next[from === oldName ? newName : from] = Object.fromEntries(
      Object.entries(bySymbol).map(([sym, targets]) => [sym, targets.map((x) => (x === oldName ? newName : x))]),
    );
  }
  machine.transitions = next;
  changed();
}

function deleteState(state) {
  machine.states = machine.states.filter((s) => s !== state);
  machine.accepting = machine.accepting.filter((s) => s !== state);
  if (machine.initial === state) machine.initial = machine.states[0];
  delete machine.transitions[state];
  for (const bySymbol of Object.values(machine.transitions)) {
    for (const sym of Object.keys(bySymbol)) {
      bySymbol[sym] = bySymbol[sym].filter((x) => x !== state);
      if (!bySymbol[sym].length) delete bySymbol[sym];
    }
  }
  changed();
}

function stopPlay() {
  if (timer) { clearInterval(timer); timer = null; }
}

// --- wiring ---------------------------------------------------------------
$('mode-dfa').addEventListener('click', () => { machine.mode = 'DFA'; changed(); });
$('mode-nfa').addEventListener('click', () => { machine.mode = 'NFA'; changed(); });
$('lang-btn').addEventListener('click', () => {
  lang = lang === 'en' ? 'fr' : 'en';
  renderStatic(); renderEditor(); renderSim();
});
$('preset-select').addEventListener('change', (e) => {
  const p = PRESETS.find((x) => x.id === e.target.value);
  if (!p) return;
  machine = structuredClone(p.machine);
  word = p.word;
  $('word-input').value = word;
  $('convert-note').hidden = true;
  stopPlay(); stepIdx = 0;
  renderEditor(); renderSim();
});
$('alphabet-input').addEventListener('change', (e) => {
  const raw = e.target.value.trim();
  let symbols = raw.split(/[,\s]+/).filter(Boolean);
  if (symbols.length === 1 && [...symbols[0]].length > 1) symbols = [...symbols[0]];
  machine.alphabet = [...new Set(symbols)];
  for (const bySymbol of Object.values(machine.transitions)) {
    for (const sym of Object.keys(bySymbol)) {
      if (sym !== EPSILON && !machine.alphabet.includes(sym)) delete bySymbol[sym];
    }
  }
  changed();
});
$('add-state-btn').addEventListener('click', () => {
  let i = machine.states.length;
  while (machine.states.includes(`q${i}`)) i++;
  machine.states.push(`q${i}`);
  changed();
});
$('convert-btn').addEventListener('click', () => {
  try {
    const { machine: dfa, subsets } = toDFA(machine);
    machine = dfa;
    const map = subsets.map((s) => `${s.name}={${s.states.join(',')}}`).join(' · ');
    const note = $('convert-note');
    note.textContent = t().converted(dfa.states.length, map);
    note.hidden = false;
    markCustom(); stopPlay(); stepIdx = 0;
    renderEditor(); renderSim();
  } catch (err) {
    const note = $('convert-note');
    note.textContent = '✕ ' + err.message;
    note.hidden = false;
  }
});
$('share-btn').addEventListener('click', async () => {
  const payload = btoa(unescape(encodeURIComponent(JSON.stringify({ machine, word }))))
    .replace(/\+/g, '-').replace(/\//g, '_');
  const url = `${location.origin}${location.pathname}#m=${payload}`;
  history.replaceState(null, '', `#m=${payload}`);
  try { await navigator.clipboard.writeText(url); } catch { /* clipboard may be blocked */ }
  const btn = $('share-btn');
  btn.textContent = t().copied;
  setTimeout(() => { btn.textContent = t().share; }, 2200);
});
$('export-btn').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify({ machine, word }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'automaton.json';
  a.click();
  URL.revokeObjectURL(a.href);
});
$('import-input').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    const m = parsed.machine || parsed;
    if (validate(m).errors.length) throw new Error(validate(m).errors[0]);
    machine = m;
    word = parsed.word || '';
    $('word-input').value = word;
    changed();
  } catch (err) {
    const note = $('convert-note');
    note.textContent = '✕ ' + err.message;
    note.hidden = false;
  }
  e.target.value = '';
});
$('word-input').addEventListener('input', (e) => {
  word = e.target.value;
  stopPlay(); stepIdx = 0;
  renderSim();
});
$('step-btn').addEventListener('click', () => {
  if (stepIdx < result.steps.length - 1) stepIdx++;
  renderSim();
});
$('play-btn').addEventListener('click', () => {
  if (timer) { stopPlay(); renderSim(); return; }
  if (stepIdx >= result.steps.length - 1) stepIdx = 0;
  timer = setInterval(() => {
    if (stepIdx < result.steps.length - 1) { stepIdx++; renderSim(); }
    else { stopPlay(); renderSim(); }
  }, 950);
  renderSim();
});
$('reset-btn').addEventListener('click', () => { stopPlay(); stepIdx = 0; renderSim(); });

// --- init -----------------------------------------------------------------
const fromHash = loadFromHash();
renderStatic();
if (fromHash) markCustom();
$('word-input').value = word;
renderEditor();
renderSim();
