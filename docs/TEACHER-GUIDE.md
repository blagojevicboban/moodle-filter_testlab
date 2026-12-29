# TestLab teacher guide

TestLab simulates the subject Software testing (Serbian secondary school curriculum for IT technicians, Prosvetni glasnik
12/2024: 68 hours of practice in the third year and 62 in the fourth). Everything runs in the browser; a graded task is checked
again on the Moodle server. The programs that students test are small and deterministic: a tiny language (TL) for test design
and coverage, JavaScript for unit tests, a model of a page, a model of a web service and a model of a server. The simulator
never shows the name of a tool. Below you find which exercise covers which topic, and which real names to say next to it.

## How to use

1. Edit a page, label or quiz description, press the TestLab button of the editor and pick an exercise (or paste
   `<div class="testlab-embed" data-testlab="1" data-preset="jest-cart"></div>`).
2. For a graded task add a question of the type *TestLab* to a quiz, pick the check (table below) and paste the scenario.
   Press *Check the question* to see what is wrong before you save.
3. During class open *Class* on an embedded exercise to see what each student did, or *Broadcast live* to let them follow
   you; for graded assignments with rubrics, enable `assignsubmission_testlab` in a Moodle Assignment.
4. Exercises whose result is a document (`doc-*`) have a form; the mark is the share of the right fields.

## Topics, exercises and checks

| Topic of the curriculum | Exercises (`data-preset`) | Check of a question |
|---|---|---|
| Black box: equivalence classes, boundary values | `design-bva`, `design-discount`, `design-find` | `design_bva`, `mutation_kill` |
| Decision tables, cause-effect graph | `design-table`, `design-graph` | `design_table` |
| Combinatorial testing | `design-pairwise` | `design_pairwise` |
| White box: statement, branch, condition, path coverage, data flow | `coverage-branches`, `coverage-conditions`, `coverage-paths`, `coverage-defuse` | `coverage` |
| Mutation testing | `design-discount`, `design-find`, `jest-cart` | `mutation_kill`, `jest_suite` |
| Unit testing of JavaScript: describe, test, expect, parameterised tests | `jest-cart` | `jest_suite`, `jest_impl` |
| Mock objects, spies, virtual time | `jest-mock`, `jest-spy` | `jest_suite` |
| Reading and repairing tests, coverage goals | `jest-flawed`, `jest-goal` | `jest_suite` |
| Web service testing: requests, status codes, checks, collections, authorization, contracts | `api-books`, `api-auth`, `api-contract` | `api_test` |
| Web application testing: locators, actions, checks, waiting | `web-login`, `web-todo`, `web-wait` | `web_test` |
| Performance testing and load testing of a server and a database | `load-shop`, `load-db`, `load-lock` | `load_find` |
| Test case, test plan, bug report, testing pyramid, terms | `doc-testcase`, `doc-bugreport`, `doc-pyramid`, `doc-terms` | `test_plan`, `bug_report`, `pyramid`, `cards` |

## Real names to say aloud

The simulator does not show them; students meet them in practice. The API is a subset made after the real tools, so the
code carries over; the differences are listed in `docs/SEMANTICS.md`.

| In TestLab | In a real project |
|---|---|
| `describe`, `test`, `expect`, `jest.fn`, `jest.spyOn`, fake timers | Jest (the same names); for Java JUnit 5 with Mockito, for C# NUnit or xUnit with Moq |
| Page object: `page.locator`, `getByRole`, `click`, `fill`, `expect(...).toBeVisible()` | Playwright (the same style); Selenium WebDriver with explicit waits |
| API client: request, status, body, collection with variables, environments | Postman collections and tests, `fetch` or an HTTP client library in code |
| Load plan: virtual users, ramp-up, think time, steps, loops | JMeter thread groups, timers and listeners; k6 and similar tools |
| Mutants and the share of killed ones | Mutation tools such as Stryker (JavaScript), PIT (Java) |
| Coverage of branches and conditions | Coverage reports of Jest (`--coverage`), JaCoCo, Coverlet |
| Test plan, test case, bug report | The tracker of the team: fields, severity and priority, steps to reproduce |

TestLab does not install a real library or driver, does not call a network and does not read a real page. Teach the
installation, the configuration file and the command line in class, and use the exercise for the thinking.

## What to know before grading

- Grading never compares text. Tests that students write are run against the correct code, against equivalent rewrites of it
  (they must pass) and against broken versions called mutants (they must fail); a test that reads the code instead of the
  behaviour fails on the rewrites. The share of killed mutants is the mark, with a limit you set (`killAtLeast`).
- Test design checks (`design_*`, `mutation_kill`, `coverage`) and document checks run on the Moodle server with the same
  engine and the same answers as the browser. Tests written in JavaScript (`jest_*`, `api_test`, `web_test`, `load_find`) run
  on the CodeLab runner; without a runner the question works as a practice exercise without a mark, and the form says so.
- Everything is deterministic: virtual time, a seeded random generator (`xorshift32`), whole numbers only in TL.
- `skip` and `only` are not allowed in graded suites, and a test without a check (`expect`) does not count.
- Students' copies of embedded exercises in `filter_testlab` are saved on the server for the number of days in the filter
  settings (365 by default) and deleted by a scheduled task; use a Quiz (`qtype_testlab`) or an Assignment
  (`assignsubmission_testlab`) for graded submissions.
- A phone works: touch and the keyboard are both supported.

## Out of scope

Real frameworks and drivers, a real browser, real network calls, containers and Compose (use ShellLab), SQL and structure
tests of a database (use DBLab), security testing (use CyberLab), continuous integration (ShellLab), visual regression.
