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
| `program` | `design` | TL source, 1 to 20000 code points |
| `inputs` | `design` | 1 to 8 inputs `{name, type: "int", min, max}`; names `a-z 0-9 _`, all different |
| `files` | `jest` | up to 16 files `src/*.js` and `tests/*.js`, at least one of each, up to 50000 code points |
| `task` | no | object; content below |
| `constraints` | no | object; content below |

No other keys are allowed. `7.0` counts as the whole number 7. A field of another module is checked as in its own
module only for its type. `program` is not parsed yet (phase B).

- `design` task: `{kind: "mutation_kill", mutants: 1-64, maxTests: 1-200, killAtLeast: 1-mutants}`, all required.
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
`jest.js` (the framework), `transform.js` (one file to a CommonJS module), `build.js` (mutants and grading), `host.js`
(the program of the runner).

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
message?, expected?, received?}]}`; `status` is `pass`, `fail` or `skip`, `name` joins the `describe` names and the test
name with ` > `. A run that did not end has `timeout: true`.

### 5.5 Grading

`jest_suite` (the student writes the tests):

1. On the files with the tests of the student: no mark when the run times out or a file has an error, when `only` or
   `skip` is used (see `forbid`), when there is no test, a test fails, or a passed test made no assertion.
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

*Not specified yet (phase B).*

## 7. Mutants

*Not specified yet (phase B).*

## 8. Coverage

*Not specified yet (phase C).*

## 9. Service model and API client

*Not specified yet (phase D).*

## 10. Page model, web driver and virtual time

*Not specified yet (phase E).*
