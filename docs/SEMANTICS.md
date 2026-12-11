# TestLab semantics (draft)

The single source of truth for what the engines do. The JavaScript engine (`filter_testlab`) and its PHP twin
(`qtype_testlab`) must behave as written here; the vector files in `tests/fixtures` check them. A section marked *not
specified yet* is written in the phase that implements it, before the code.

## 1. General rules

- Simulation is deterministic: no `Date.now()`, no `Math.random()`. Time is virtual. Randomness comes from `xorshift32`
  with the seed of the exercise.
- The numbers of TL are signed 32-bit integers. There is no floating point in TL. Money is a whole number of the smallest
  unit.

## 2. Integers (`engine/fixed`)

- Operands must be in -2147483648 to 2147483647 (`not_int32`).
- `add`, `sub`, `mul`, `neg` wrap around: the lowest 32 bits of the exact result, as in unchecked Java and C#.
- `div` truncates towards zero, `rem` has the sign of the dividend. A zero divisor is an error (`division_by_zero`).
  The smallest number divided by -1 gives the smallest number.

## 3. Randomness (`engine/prng`)

`xorshift32` with the shifts 13, 17, 5 on an unsigned 32-bit state. The state starts as the seed; seed 0 is replaced by
0x9E3779B9. `next` gives the new state. `between(min, max)` is `min + next mod (max - min + 1)`.

## 4. The `testlab-v1` format

A JSON object of at most 256 KiB (UTF-8) with nesting of at most 32 levels.

| Key | Required | Value |
|---|---|---|
| `schema` | yes | `"testlab-v1"` |
| `module` | yes | `design`, `coverage`, `jest`, `web`, `api`, `load`, `document` |
| `preset` | no | id of the ready exercise it came from: `a-z 0-9 -`, 1 to 64 |
| `meta` | no | `title` (up to 200 code points), `seed` (whole number, 0 to 2^32-1) |
| `program` | `design` (not `bva`, `table`, `pairwise`) | TL source (section 6), 1 to 20000 code points; its first function takes the inputs, with their names and in their order |
| `inputs` | `design` (not `table`, `pairwise`) | 1 to 8 inputs `{name, type: "int", min, max}`; names `a-z 0-9 _`, all different |
| `files` | `jest` | up to 16 files `src/*.js` and `tests/*.js`, at least one of each, up to 50000 code points |
| `task` | no | object; content below |
| `constraints` | no | object; content below |

No other keys are allowed. `7.0` counts as the whole number 7. A field of another module is checked as in its own
module only for its type.

- `design` task, by `kind`; every kind may have `spec` (what the program or system must do, up to 2000 code points):
  - `mutation_kill`: `mutants` 1-64, `maxTests` 1-200, `killAtLeast` 1-`mutants`, all required; `hidden` (the student
    does not see the program).
  - `bva`: `partitions` `{input: [start, ...]}`, `maxTests` 1-200, both required; `hidden`. The starts are the first
    values of the equivalence classes after the first one: 1 to 10 ascending numbers above `min`, up to `max`.
  - `table`: `conditions` (1-6 names), `actions` (1-6 `{name, when}`), both required; `impossible`, `form` (`table` or
    `graph`), `maxRules` 1-64. `when` and `impossible` are expressions over `c1` to `c6` (section 8.2).
  - `pairwise`: `parameters` (2-8 `{name, values}`, 2-6 values each), `maxCases` 1-200, both required.
- `jest` files: at least one test file is `tests/*.test.js` or `tests/*.spec.js`; other files under `tests/` are helpers.
- `jest` constraints: `editable` (paths that are in `files`), `timeoutMs` (100 to 10000).
- `jest` task, every key optional: `mutants` (up to 20 changes), `equivalent` (up to 10 changes), `killAtLeast` (1 to the
  number of mutants; without it all of them), `forbid` (of `only`, `skip`; without it both), `hidden` (test files of
  `files` that the student does not get).
- A change is `{file, find, replace}` or `{file, content}`; `file` is a file under `src/`. `find` must occur exactly once
  in it (checked when the question is saved and again when it is graded).

### 4.1 Error codes

Both validators report the same codes in the same order: `too_large`, `json`, `not_object`, `too_deep` (each alone),
then `schema`, `module`, `unknown_key`, `preset`, `meta`, `title`, `seed`, `program`, `inputs`, `files`, `task`,
`constraints`.

## 5. The mini test framework (`runtime/`)

Plain scripts without imports and without the DOM, the same in the browser and on the CodeLab runner:
`jest.js` (the framework), `transform.js` (one file to a CommonJS module), `cover.js` (coverage), `build.js` (mutants
and grading), `host.js` (the program of the runner).

### 5.1 Files and modules

- Every file is an ES module or CommonJS. `import` and `export` (all static forms) become `require` and `exports` with
  live bindings. Not supported: `import()`, `import.meta`, `await` outside a function, tagged-template `each` tables.
- Only relative paths between the files of the exercise can be imported; `.js` may be left out. A file under `src/`
  cannot import a test.
- Test files are `tests/*.test.js` and `tests/*.spec.js`. Each has its own module registry and mocks.
- Available besides the test globals: ECMAScript built-ins, `console`, the timers and `Date`. No DOM, no network, no
  Node.js APIs, no `eval` on the runner.

### 5.2 API

- `describe`, `test`, `it` (with `.only`, `.skip`, `.each`), `test.todo`, `beforeAll`, `afterAll`, `beforeEach`,
  `afterEach`, `done` callbacks and async functions.
- `expect(x)` with `.not`, `.resolves`, `.rejects`: `toBe`, `toEqual`, `toStrictEqual`, `toMatchObject`, `toBeTruthy`,
  `toBeFalsy`, `toBeNull`, `toBeUndefined`, `toBeDefined`, `toBeNaN`, `toBeGreaterThan(OrEqual)`,
  `toBeLessThan(OrEqual)`, `toBeCloseTo`, `toBeInstanceOf`, `toContain`, `toContainEqual`, `toHaveLength`, `toMatch`,
  `toHaveProperty`, `toThrow`, `toHaveBeenCalled`, `toHaveBeenCalledTimes`, `toHaveBeenCalledWith`,
  `toHaveBeenLastCalledWith`, `toHaveBeenNthCalledWith`.
- `expect.any`, `anything`, `objectContaining`, `arrayContaining`, `stringContaining`, `assertions`, `hasAssertions`.
  An assertion on a promise counts even when it is not awaited.
- `jest.fn` (`mockReturnValue(Once)`, `mockImplementation(Once)`, `mockResolvedValue(Once)`, `mockRejectedValue(Once)`,
  `mockClear`, `mockReset`, `mockRestore`, `mock.calls`, `mock.results`), `jest.spyOn`, `jest.mock` (with a factory or
  automatic, moved above the imports), `unmock`, `requireActual`, `clearAllMocks`, `resetAllMocks`, `restoreAllMocks`.
- `jest.useFakeTimers`, `useRealTimers`, `advanceTimersByTime(Async)`, `runAllTimers`, `runOnlyPendingTimers`,
  `clearAllTimers`, `getTimerCount`, `setSystemTime`, `now`.

### 5.3 Time and randomness

The clock is virtual in both modes and starts at 2026-01-01T00:00:00Z in each test file. With "real" timers, pending
timers run by themselves, in order, while a test waits for a promise; with fake timers only the `jest` calls move the
clock. `Math.random` is `xorshift32` with the seed of the exercise. The time zone is the one of the machine, so exercises
use the UTC methods of `Date`.

### 5.4 Report

`{passed, failed, skipped, only, skip, errors: [{file, message}], logs, tests: [{file, name, status, assertions,
message?, expected?, received?}], coverage?}`; `status` is `pass`, `fail` or `skip`, `name` joins the `describe` names and the test
name with ` > `. A run that did not end has `timeout: true`.

`coverage` is there when the files under `src/` were measured: a run in the browser and the run on the correct code when
grading. For every such file, also one that nothing imported: `{file, statements: [covered, total], branches:
[covered, total], lines}`, `lines` being those with something that did not run. A statement counts when it starts; the
body of an arrow function written as an expression is a statement too. Branches are both outcomes of `if` and `?:`,
every `case`, and every operand of `&&`, `||` and `??`. Loops and default values are not branches. Test files cannot
reach the counters.

### 5.5 Grading

`jest_suite` (the student writes the tests):

1. On the files with the tests of the student: no mark when the run times out or a file has an error, when `only` or
   `skip` is used (see `forbid`), when there is no test, a test fails, or a passed test made no assertion.
   With `minBranchCoverage`, also no mark when fewer than that many percent of the branches of all files under `src/`
   ran.
2. No mark when a test fails on an equivalent variant.
3. A mutant is killed when a test fails on it, a file does not load, or the run times out.
4. The mark is `min(killed, killAtLeast) / killAtLeast`.

`jest_impl` (the student writes the code): the share of the tests of the teacher that pass.

Only the editable files of a response are used. `constraints.timeoutMs` (default 2000) limits one run; a variant gets at
most ten times the duration of the first run, and at least 500 ms.

### 5.6 What graded files cannot do

- Every variant runs in a `vm` context of its own, without objects of Node.js; the verdict is put together outside it,
  so no file can write the result or see which variant runs other than by behaviour.
- The built-in prototypes and `Object`, `Function`, `Array`, `Promise`, `JSON`, `Reflect` and the error types are frozen
  before any file runs. `Math` and `Date` stay open to `jest.spyOn`.
- `toString()` of a function gives no source and stack traces are empty.
- The runner takes at most 65536 characters of program and of each file, so the parser, the framework and the response
  go to the standard input of `host.js`, which has no such limit.

## 6. TL: grammar and execution

```
program   = function { function }
function  = "fn" name "(" [ name { "," name } ] ")" block
block     = "{" { statement } "}"
statement = "let" name "=" expr ";" | name "=" expr ";" | name "[" expr "]" "=" expr ";"
          | "if" "(" expr ")" block [ "else" ( block | if-statement ) ]
          | "while" "(" expr ")" block | "return" expr ";"
expr      = binary operators, weakest first: ||  &&  == !=  < <= > >=  + -  * / %
unary     = "-" unary | "!" unary | primary { "[" expr "]" }
primary   = number | name | name "(" [ expr { "," expr } ] ")" | "len" "(" expr ")"
          | "[" [ expr { "," expr } ] "]" | "(" expr ")"
```

- Numbers are 0 to 2147483647; `//` starts a comment. Names are ASCII letters, digits and `_`; `fn`, `let`, `if`,
  `else`, `while`, `return` and `len` are reserved.
- The first function is the one under test. A function has one scope: its parameters and every variable set with `let`.
  `name = ...` needs a variable that has a value.
- A value is a number or an array of numbers. Arrays are values: assigning or passing one copies it. Conditions,
  comparisons and `! && ||` use numbers: 0 is false, the result is 0 or 1. `&&` and `||` evaluate the right side only
  when needed.
- The outcome of a run is the returned value in JSON (`850`, `[1,2]`) or `error:` with `division_by_zero`, `index`,
  `type`, `unknown_name`, `no_return`, `arguments`, `step_limit` (20000 statements and expressions), `depth_limit`
  (50 calls), `array_limit` (1000 items).
- Parse errors, each with a line: `syntax` (also nesting or a chain of one level deeper than 100), `duplicate`,
  `unknown_function`, `arguments`.

## 7. Mutants

1. Every function, statement by statement, in the order of the source. A statement `=`, `[ ]=`, `if` or `while` is first
   removed. `if` and `while` then get their condition negated. Inside, in order: an operator is replaced (`<` by `<=`
   and `>=`, `<=` by `<` and `>`, `>` by `>=` and `<=`, `>=` by `>` and `<`, `==` and `!=` by each other, `+` and `-`,
   `*` and `/` by each other, `%` by `*`, `&&` and `||`), a number `n` by `n+1` and by `n-1` when not negative. At most
   200 mutants.
2. A mutant that gives the same outcome as the program on every probe is dropped. Probes: for every input `min`,
   `min+1`, `max-1`, `max`, 0 and every number of the program with its neighbours, inside the range; all their
   combinations, or 500 drawn with the seed when there are more; then 200 random inputs.
3. The rest is shuffled with `xorshift32` of the seed (Fisher-Yates), the first `mutants` are taken and put back in the
   order of the source.

Both engines do this the same way; `tests/fixtures/design-vectors.json` checks them. The default seed is 0.

## 8. Test design

The response is one object; only what the kind needs is read, at most 200 rows. The mark is from 0 to 1.

### 8.1 Test cases (`mutation_kill`, `bva`)

`{tests: [{in: [..], expect}], starts: {input: [..]}}`. `expect` is a number, a list of numbers or `"error"`. A test
case does not count when an input is not a whole number in its range, when `expect` differs from the outcome of the
program (a `bva` task without a program does not check it), or when it is over `maxTests`.

- `mutation_kill`: the report also gives the share of mutants killed in percent and the equivalent ones, the variants
  of section 7 that no probe told apart.
- `mutation_kill`: a mutant is killed when the outcome of a counting test case differs. The mark is
  `min(killed, killAtLeast) / killAtLeast`, where `killAtLeast` is at most the number of mutants made.
- `bva`: the boundary values of an input are the first and last number of every class. For the inputs of `partitions`:
  (class starts found + boundary values used by a counting test case) / (max(real, given) class starts + boundary
  values).

### 8.2 Decision tables and cause-effect graphs (`table`)

Expressions: `c1` to `c6`, `not` (`!`), `and` (`&&`), `or` (`||`), parentheses, from the strongest; up to 200
characters. The combinations of the conditions for which `impossible` is false are the ones that count.

- `form: "table"` (default): `{rules: [{when: "YN-", then: [action index, ..]}]}`; `-` stands for both values. Only the
  first `maxRules` rules count (default 2^conditions). A combination is right when at least one rule matches it and
  every matching rule has exactly the actions whose `when` is true. The mark is the share of right combinations.
- `form: "graph"`: `{effects: ["c1 and not c2", ..]}`, one expression for every action. The mark is the share of effects
  equal to `when` on every combination that counts.

### 8.3 Pairs (`pairwise`)

`{rows: [[value index, ..], ..]}`. The mark is the share of pairs of values of two parameters that appear together in
one of the first `maxCases` complete rows.

## 9. Coverage of a TL program

A scenario of the module `coverage` has `program`, `inputs` and `task: {criterion, target?, maxTests, spec?}`. The
response is `{tests: [{in: [..]}]}`: no expected results. A test case counts when its inputs are in range and it is
among the first `maxTests`. A run that ends with an error covers what it ran.

| `criterion` | What there is to cover |
|---|---|
| `statements` | every `let`, `=`, `[ ]=`, `if`, `while` and `return` of every function |
| `branches` | both outcomes of every `if` and `while`; for `while` also the check after a round |
| `conditions` | both values of every condition of an `if` or `while`: the operands of `&&`, `||` and `!`. A number is not a condition, and one that is not evaluated covers nothing |
| `paths` | every sequence of outcomes of the decisions of the first function up to a `return`, with every loop run no or one time. A run that stops with an error or goes round a loop twice follows none of these. Decisions of called functions are not part of the path. At most 64 paths, else the criterion cannot be asked for |
| `defuse` | every pair of a line that gives a variable its value (a parameter is set on the line of its function) and a line that reads it with no other value in between, per function; `a[i] = v` reads and sets `a` |

Paths and pairs are found from the source, so some of them may be impossible; `target` is then below 100. The scenario is
not valid when the program has nothing of the criterion. With `needed` = `target` percent (default 100) of the items,
rounded up, the mark is `min(covered, needed) / needed`.

Both engines give the same items with the same keys and the same runs cover the same ones;
`tests/fixtures/design-vectors.json` checks them.

## 10. Service model and API client

*Not specified yet (phase D).*

## 11. Page model, web driver and virtual time

*Not specified yet (phase E).*
