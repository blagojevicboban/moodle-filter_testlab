# Changelog

## 0.4.0 (2026-12-11)

White box testing.

- Coverage exercises: statements, branches, conditions, paths and definition-use pairs of a TL program, with the control
  flow graph and the covered lines in colour. Four ready exercises.
- Test design with mutants shows the mutation score and the equivalent mutants.
- Unit testing shows the statement and branch coverage of the files under `src/`; `minBranchCoverage` of the `jest` task
  asks for a share of the branches.

## 0.3.0 (2026-12-11)

Test design is interactive.

- TL, a small deterministic language for the programs under test, with an interpreter.
- A generator of mutants of a TL program; mutants that no probe tells apart are left out.
- Exercises: equivalence classes and boundary values, decision tables, cause-effect graphs, pairs of values, test cases
  that kill mutants, also of a program the student does not see.
- Six ready exercises of test design.
- The `design` task of `testlab-v1` has the kinds `bva`, `table` and `pairwise` beside `mutation_kill`, and `spec` and
  `hidden`. The program is now parsed and must take the inputs.

## 0.2.0 (2026-12-11)

JavaScript unit testing is interactive.

- A mini test framework in the style of Jest: `describe`, `test`, `each`, hooks, `expect` matchers, `jest.fn`, `spyOn`,
  `mock`, fake timers; `import` and `export` between the files of an exercise.
- A workspace with the files in tabs (CodeMirror), a report with expected and received values, watch mode, and a check
  of the tests against mutants and equivalent variants. Tests run in a Worker inside a sandboxed frame without network.
- Two ready exercises: a shopping cart and a reminder with a mocked mail server.
- The `jest` task of `testlab-v1`: `mutants`, `equivalent`, `killAtLeast`, `forbid`, `hidden`.

## 0.1.0 (2026-12-11)

First version, the skeleton of the plugin: read-only view of exercises, the `testlab-v1` format, the integer arithmetic
and random generator of the engine, and a trial of the mini test framework.
