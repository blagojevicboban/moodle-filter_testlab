# TestLab filter for Moodle (filter_testlab)

**Website:** [TestLab on CodeLab Edu](https://codelabedu.com/software-testing-lab-moodle) · [playground](https://codelabedu.com/play-testlab) · [free question packs](https://codelabedu.com/packs)

TestLab turns an exercise embedded in any Moodle text into a software testing laboratory in the browser: designing test
cases, code coverage and mutation testing, JavaScript unit testing, testing web applications and web services, load
testing and test documents. It follows the Software testing subject of the Serbian secondary school curriculum for IT
technicians (Prosvetni glasnik 12/2024). Tools are simulated, with no vendor names or looks.

TestLab is a family of four plugins: `filter_testlab` (this one: the laboratory), `tiny_testlab` (a TinyMCE button
that inserts exercises), `qtype_testlab` (quiz questions graded on the server) and `assignsubmission_testlab`
(assignment submissions).

**Status: 1.1.0 stable.** Test design works: equivalence classes and boundary values, decision tables, cause-effect
graphs, pairs of values and test cases that kill mutants of a program written in TL, a small language
([docs/SEMANTICS.md](docs/SEMANTICS.md), sections 6 to 8). White box testing works: statement, branch, condition and path
coverage and definition-use pairs of a TL program, with its control flow graph (section 9). JavaScript unit testing works: a workspace with the files in tabs, a mini test framework in
the style of Jest (`describe`, `test`, `expect`, `jest.fn`, `spyOn`, `mock`, fake timers) that runs in the browser, and
a check of the tests against mutants, with the coverage of the code. Web service testing works: the tests call a simulated service (resources, validation, paging, API key or token
authentication, rate limit) with an HTTP-like client and check the answers and JSON schemas; a form tries requests by hand
([docs/SEMANTICS.md](docs/SEMANTICS.md), section 10). Web application testing works: the tests drive a simulated application with
the page object of a web driver (locators, actions, assertions that wait in virtual time), and a panel runs the steps by hand and
writes them as a test (section 11). Load testing works: the tests run a plan of virtual users on a simulated server (workers, queue, cache, database, locks) in virtual time and state limits on the response times, errors and throughput; a panel runs a plan and draws the result (section 12). Documents work: a form for a test case, a test plan, a bug report, the numbers of the testing pyramid or cards of terms, graded by rules without running anything (section 13). What the framework supports and how it
differs from the real tools: [docs/SEMANTICS.md](docs/SEMANTICS.md), section 5.

## Use

```html
<div class="testlab-embed" data-testlab="1" data-preset="jest-cart"></div>
```

Ready exercises (39): `design-discount`, `design-bva`, `design-find`, `design-table`, `design-graph`, `design-pairwise`,
`coverage-branches`, `coverage-conditions`, `coverage-mcdc`, `coverage-paths`, `coverage-defuse`, `jest-cart`, `jest-mock`,
`jest-spy`, `jest-flawed`, `jest-goal`, `jest-tdd`, `jest-param`, `jest-doubles`, `api-books`, `api-auth`, `api-contract`,
`api-openapi`, `api-workflow`, `api-mock`, `web-login`, `web-todo`, `web-wait`, `web-auth`, `web-nav`, `load-shop`,
`load-db`, `load-lock`, `load-db-bench`, `doc-testcase`, `doc-bugreport`, `doc-pyramid`, `doc-terms`, `doc-strategy`.

or with a scenario of your own in `data-config` (JSON, format in [docs/SEMANTICS.md](docs/SEMANTICS.md)).

## Install

Moodle 4.5 to 5.3, PHP 8.2 or later (64-bit). Put the plugin in `filter/testlab`, run the upgrade and switch the filter
on in *Site administration > Plugins > Filters > Manage filters*.

## Development

```bash
node --import ./tests/register.mjs --test tests/unit/*.test.mjs
node tests/fixtures/make-fixed-vectors.mjs    # after a change of the arithmetic or the generator
node tests/fixtures/make-schema-vectors.mjs   # after a change of the format
node --import ./tests/register.mjs tests/fixtures/make-design-vectors.mjs   # after a change of TL or the grading
```

The three vector files are copied to `qtype_testlab`, whose PHPUnit tests run the same cases.

## Support the project

This plugin is free and open source, and every feature in it stays free. If it is useful in your teaching, you can support its development:

- [Sponsor on GitHub](https://github.com/sponsors/blagojevicboban)
- [Donate via PayPal](https://paypal.me/blagojevicboban)

A donation is voluntary. It does not unlock features or buy support. Bug reports and ideas are just as welcome in the issue tracker of this repository.

## License

GNU GPL v3 or later.
