# Changelog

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
