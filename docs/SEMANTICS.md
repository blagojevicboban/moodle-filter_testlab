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
- `jest` constraints: `editable` (paths that are in `files`), `timeoutMs` (100 to 10000). The content of the `jest` task
  is checked from phase A, with its first grading.

### 4.1 Error codes

Both validators report the same codes in the same order: `too_large`, `json`, `not_object`, `too_deep` (each alone),
then `schema`, `module`, `unknown_key`, `preset`, `meta`, `title`, `seed`, `program`, `inputs`, `files`, `task`,
`constraints`.

## 5. The mini test framework (`engine/jest.js`)

One file without imports and without the DOM. On the CodeLab runner it is sent unchanged as `jest.mjs` beside the
CommonJS program `prog.js`, which loads it with `import()`; `tests/fixtures/probe-*` is the trial of this. The report is
`{passed, failed, tests: [{name, ok, message?}]}`; `name` joins the `describe` names and the test name with ` > `.

The runner takes at most 5 files of 65536 characters beside the program, named with letters, digits, `_` and one dot, and
no folders. The virtual `src/` and `tests/` files of an exercise therefore cannot be sent as files of their own: phase A
sends them as data in one file.

*The supported API is not specified yet (phase A).* Version 0.1 has `describe`, `test`, `it`, `expect().toBe`,
`expect().toEqual` (a property holding `undefined` counts as absent; other objects than arrays and plain objects are
compared by identity).

Required of phase A, because the tests of a student are graded:

- A grade needs mutants; equivalent variants of the correct code must pass too.
- A test cannot read the text of a file in `src/`, and `toString()` of its functions does not give the code.
- A test runs without `process` and `require` of Node.js, and cannot forge the report by writing it itself.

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
