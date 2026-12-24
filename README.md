# AutomataLab — DFA & NFA simulator

**Build a finite automaton, watch it read a word, step by step — in your browser, no install.**

▶ **Live demo: https://moulayid.github.io/AutomataWithSimpleGui/**

[![Release](https://img.shields.io/github/v/release/MOULAYID/AutomataWithSimpleGui?label=release)](https://github.com/MOULAYID/AutomataWithSimpleGui/releases/latest)
[![CI](https://github.com/MOULAYID/AutomataWithSimpleGui/actions/workflows/ci.yml/badge.svg)](https://github.com/MOULAYID/AutomataWithSimpleGui/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

[![AutomataLab simulating an NFA that accepts words ending in "ab"](docs/screenshot.png)](https://moulayid.github.io/AutomataWithSimpleGui/)

## ✨ New release — AutomataLab v1.0.0 (December 2026)

The 2020 JavaFX class project is reborn as a web app: **DFA + NFA** in one
editor, live state diagram, step-by-step word simulation, NFA → DFA
conversion, presets, shareable links, and an English/French interface.
See the [v1.0.0 release notes](https://github.com/MOULAYID/AutomataWithSimpleGui/releases/tag/v1.0.0).

AutomataLab is a free teaching tool for formal-languages students and teachers:
define a deterministic (DFA) or nondeterministic (NFA) finite automaton in a
transition table, see it as a state diagram, then test words with a step/play
trace that highlights the active states at every symbol.

## Features

- **DFA and NFA** in one editor — multiple targets and ε-transitions in NFA mode
- **Table ⇄ diagram**: edit the transition table, the SVG state diagram updates live
- **Step-by-step simulation**: play or step through a word, active state set highlighted,
  with a plain-language verdict (accepted / dead transition / illegal symbol / ended non-accepting)
- **NFA → DFA conversion** by subset construction, with the subset mapping shown
- **Presets**: even number of 1s, ends with `ab`, contains `101`, binary divisible by 3, `a*b*` with ε
- **Shareable links** (machine encoded in the URL), JSON import/export
- **English / Français** interface
- Precise validation: unknown states, nondeterminism in DFA mode, symbols outside
  the alphabet, incomplete DFAs — reported, never silently ignored

## Run it

It's a static site with zero dependencies and no build step:

```bash
git clone https://github.com/MOULAYID/AutomataWithSimpleGui.git
cd AutomataWithSimpleGui
python3 -m http.server 8000   # or: npm run serve
# open http://localhost:8000
```

## Test the engine

The simulation core (`assets/automaton.js`) is pure and dependency-free:

```bash
npm test
```

Tests cover DFA/NFA/ε semantics, the empty word, illegal symbols, dead
transitions, validation, and subset-construction equivalence (converted DFA
checked against its NFA on every word up to length 6).

## History

This started in 2020 as a JavaFX class project ("Automata with a Simple GUI",
French UI, two symbols, transition table). The original code is preserved
untouched in [`legacy/`](legacy/). The 2026 web rebuild fixes its known bugs —
the empty word was always rejected, symbols outside the alphabet were silently
treated as "stay", and the delete button also fired "add" — and adds NFA
support, visualization, traces, and conversion.

## License

MIT — see [LICENSE](LICENSE).
