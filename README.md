# Finite Automata with JavaFX

A small desktop teaching project for testing whether a finite automaton accepts a string over a two-symbol alphabet, such as `0` and `1` or `a` and `b`.

## Try the workflow

1. Select two symbols and define the automaton’s transitions.
2. Choose the initial state and mark the accepting states.
3. Enter a string and use the interface to check its result.

[Original instructions](src/instructions.jpg) · [Original design sketch](src/idea.jpg)

## Open the source

Import `src` into a Java project configured with JavaFX and FXML support. Start with the [interface controller](src/sample/Controller.java) to see how the input and state controls work. The repository provides source and original instructions. A packaged application and repeatable build command were not available to verify.
