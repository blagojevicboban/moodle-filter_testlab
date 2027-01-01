# Changelog

## 1.2.0 (2027-01-01)

- Optional Lab Tutor: with the plugin `local_labtutor` installed and switched on, a tutor character beside an exercise gives three levels of hints, never the solution. Without that plugin nothing changes.
- The colours follow the dark theme of Moodle (`data-bs-theme="dark"`).

## 1.1.0 (2026-12-30)

- 11 new curriculum exercises (39 total): `jest-tdd`, `jest-param`, `jest-doubles`, `api-openapi`, `api-workflow`, `api-mock`,
  `web-auth`, `web-nav`, `load-db-bench`, `doc-strategy` and `coverage-mcdc`.
- MC/DC coverage criterion (`mcdc`) for TL programs (short-circuit independence pairs, matching `qtype_testlab` 1.1.0).
- Visual sandboxed page preview (`page.html()`), locator stability indicator and one-click Insert into test in Web, API and Load panels.
- Environment selector in the API request form and `{{var}}` interpolation in headers set via `client.setHeader()`.
- Standalone HTML test execution report export (`Export report (HTML)`).
- Localized field labels, options, conditions, actions and parameters for built-in document and test-design presets (`en`, `sr_lt`, `sr_cr`),
  plus Serbian Latin and Cyrillic keyword stems for `doc-testcase` and `doc-bugreport`.
- Read-only embed mode (`data-readonly="1"`).
- Student work persistence on the server, Class view and live teacher broadcast (`classlive`), scheduled cleanup task and Privacy API.
  Class view also lists the students who have not started and respects separate groups.
- The viewer is called once for a page, in the context of the page, however many texts have an exercise.
- The unit testing workspace takes `canCheck: false`, which hides the check against the mutants.

## 1.0.0 (2026-12-12)

First stable release.

- The library has 28 exercises that cover every outcome of the Software testing subject that TestLab covers; the new one is
  `jest-spy` (a spy on a logger, five mutants).
- Teacher guide `docs/TEACHER-GUIDE.md`: topics of the curriculum, exercises and checks, real tool names to say next to the
  simulator.
- Demo courses in English and Serbian: one page per exercise and a quiz with nine questions graded on the server.
- Marked `MATURITY_STABLE`.

## 0.8.0 (2026-12-12)

Documents and pedagogy.

- New module `document`: a form that the student fills in, graded without a runner. Four kinds: `test_plan` (a test case or
  plan: steps written as action | expected result, checked for format, vague results and repeated steps), `bug_report`
  (required parts, words that must or must not appear, the kind and severity of the defect), `pyramid` (numbers within a
  tolerance) and `cards` (terms matched with their meaning). The mark is the share of the right fields, and the report says why
  a field is not right.
- Four ready exercises: `doc-testcase`, `doc-bugreport`, `doc-pyramid`, `doc-terms`.
- Two ready unit testing exercises: `jest-flawed` (find the flaws of the tests of a stock: a test without a check, a test that
  needs the one before, a check that cannot fail) and `jest-goal` (complete the tests to a goal of coverage and mutants).
- `engine/docs` has a PHP twin; both are tested with the same vectors. The format has 31 more vectors.
- Documented in `docs/SEMANTICS.md`, section 13.

## 0.7.0 (2026-12-12)

Load and performance testing.

- New module `load`: the student writes performance tests (the framework of unit testing) for a simulated server. The server is
  the model in `src/system.js` (workers, waiting queue, timeout, cache, a database with a pool of
  connections, indexes and large results, locks); the built-in module `testlab/load` gives `simulate`, `capacity` and `percentile`.
- The simulator runs virtual users (ramp-up, think time, steps, loops) in virtual milliseconds with the seeded `xorshift32`, so
  the same plan always gives the same figures: throughput, mean, 50th, 90th, 95th and 99th percentile, errors, results by
  address and by second, utilization.
- Mutated servers are changes of the model, graded as the mutants of unit testing.
- The panel "Run a load test": a plan from a form, the figures, two charts, tables by address and by second, and the plan as
  the code of a test.
- Three ready exercises: `load-shop`, `load-db`, `load-lock`.
- `runtime/load.js` is a new script; the runner program reads it when it is sent (`sources.load`).
- Documented in `docs/SEMANTICS.md`, section 12.

## 0.6.0 (2026-12-12)

Web application testing.

- New module `web`: the student writes tests for a simulated web application with the page object of a web driver. The
  application is the model in `src/app.js` (pages as functions of the state, handlers of events, timers); the built-in module
  `testlab/web` gives `launch` and `h`.
- Locators (role, label, text, test id, placeholder, CSS), actions (`click`, `fill`, `check`, `selectOption`, `press`, ...),
  strict mode, and assertions (`toBeVisible`, `toHaveText`, `toHaveURL`, ...) that wait in virtual time. The failure messages
  show the page as text.
- Mutated applications are changes of the model, graded as the mutants of unit testing.
- The panel "Drive the page": steps by hand on a fresh page, the page after each step, and the steps written as the code of a
  test (the recorder).
- Three ready exercises: `web-login`, `web-todo`, `web-wait`.
- `runtime/web.js` is a new script; the runner program reads it when it is sent (`sources.web`). Matchers get `this.isNot`
  (needed by the assertions that wait).
- Documented in `docs/SEMANTICS.md`, section 11.

## 0.5.0 (2026-12-11)

Web service testing.

- New module `api`: the student writes tests (the framework of unit testing) for a simulated web service. The service is
  the model in `src/service.js`, which the tests import; the built-in module `testlab/api` gives `createClient` with an
  HTTP-like client, `validateSchema` and the matcher `toMatchSchema`.
- The service: resources with validation, paging, filters and sorting, API key or bearer token authentication with roles
  and the end of a token, a rate limit, status codes and headers as the model says, and its own clock (`client.wait`).
- Mutated services are changes of the model, graded as the mutants of unit testing.
- A form for trying requests by hand, against the same service in the same sandbox.
- Three ready exercises: `api-books`, `api-auth`, `api-contract`.
- `runtime/service.js` is a new script; the runner program reads it when it is sent (`sources.service`).
- Documented in `docs/SEMANTICS.md`, section 10.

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
