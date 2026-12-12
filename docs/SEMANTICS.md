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
| `files` | `jest`, `api` | up to 16 files `src/*.js` and `tests/*.js`, at least one of each, up to 50000 code points |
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
- `api` is the unit testing of a web service (section 10): it has the same `files`, `task` and `constraints` as `jest`, and
  `files` must also have `src/service.js`, the model of the service.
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

The module `api` tests a simulated web service. It is the unit testing of section 5 with one more module for the tests to
require: `testlab/api`, a built-in module of the framework (the other imports are still only the files of the exercise).
The service has no network and no real time. It exists only inside the run, in memory, and every `createClient()` starts a
new one from the seed of the model, so the tests do not depend on each other.

Grading is the grading of `jest_suite` (section 5.5; the check of the question is `api_test`): the tests must pass on the
model of the exercise and its equivalent variants and fail on the mutants. A mutant is a change of `src/service.js`, which
is the model written as `module.exports = {...}`, so every property of the model below can be broken by a mutant.

### 10.1 The client

```js
import model from '../src/service';
import {createClient, validateSchema} from 'testlab/api';
const client = createClient(model, {env: 'dev'});   // env is optional
const res = await client.post('/books', {title: 'x'}, {headers: {'X-Key': 'k'}, query: {a: 1}});
```

- `client.get(url, options)`, `delete(url, options)`; `post`, `put`, `patch(url, body, options)`;
  `client.request({method, url, query, headers, body})`. All return a promise. Options: `query` (an object, joined with the
  query of the url) and `headers`.
- A body that is an object or array is sent as JSON with `Content-Type: application/json`. A text body is sent as it is; it
  is read as JSON only when its `Content-Type` says JSON.
- `{{name}}` in the url, query, headers and body (also inside nested values) is replaced from `client.vars`; a variable that
  is not set is an error. `client.setHeader(name, value)` sets a header for all requests, `client.clearHeaders()` removes
  them. Header names are case insensitive.
- `model.environments`: `{name: {baseUrl, vars}}`. With `env`, `client.vars` starts as the `vars` of the environment, and
  an absolute url must start with its `baseUrl`; any other address is an error ("No network"). Without `env` only urls that
  start with `/` are allowed.
- `client.wait(ms)` moves the clock of the service (rate limit and the end of a token); `client.now()` reads it;
  `client.reset()` returns the state to the seed and clears `client.history`.
- The response: `status`, `statusText`, `ok` (2xx), `headers` (names in lower case), `body` (decoded JSON, or `undefined`
  for 204), `text`, `json()` (a copy of the body; an error when there is none), `time` (virtual milliseconds), `method`,
  `url`. `client.history` lists `{method, url, status, time}` of the requests.
- The clock of the service starts at 0 and moves only by `latency` (default 10 ms) of every request and by `wait()`. It is
  not the clock of `jest.useFakeTimers()`.
- `expect(value).toMatchSchema(schema)` and `validateSchema(value, schema)` (a list of `{path, message}`, empty when the
  value fits) check a value against the subset of JSON Schema in 10.3.

A bad request of the test (unknown method, missing variable, address outside the service, body over 20000 characters) is an
error thrown by the client, so the test fails; the service itself answers with a status.

### 10.2 The model

| Key | Meaning |
|---|---|
| `name` | text |
| `basePath` | prefix of all routes, e.g. `/api/v1` |
| `latency` | milliseconds every request takes (default 10) |
| `created`, `removed` | status of a successful POST (default 201) and DELETE (default 204) |
| `location` | whether POST answers with the header `location` (default true; `false` turns it off) |
| `auth` | `{type: 'apikey', header, keys}` or `{type: 'bearer', login, ttl, users}` (below) |
| `rateLimit` | `{max, window}`: at most `max` requests of one caller in each window of `window` ms of the clock |
| `environments` | see 10.1 |
| `resources` | `{name: {path, fields, seed, protect, admin, pageSize, maxLimit, methods}}` |

A resource has the routes `path` (`GET` list, `POST`) and `path/:id` (`GET`, `PUT`, `PATCH`, `DELETE`); `methods` limits
them. `id` is a whole number given by the service (the largest id plus 1; a seed record without one gets the next).
`fields` is `{name: {type, required, secret, enum, minimum, maximum, minLength, maxLength, pattern}}`, with the rules of
10.3. `secret` fields are stored but never sent. `seed` is the records at the start.

Answers, in the order the service decides them:

1. No route: 404 `not_found`. A body that is text: 415 `unsupported_media_type`, or 400 `bad_json` when the type says JSON.
2. A method in `protect` without credentials: 401 `unauthorized` (header `www-authenticate`), or `token_expired`.
3. Rate limit: 429 `rate_limited` with `retry-after` (seconds, rounded up) and `x-ratelimit-limit` and
   `x-ratelimit-remaining` of 0. The answers of steps 4 to 7 carry the two `x-ratelimit-` headers. The caller is the key, the user, or
   `anonymous`; requests that were refused with 401 are not counted.
4. A method that the route does not have: 405 `method_not_allowed` with `allow`. A method in `admin` for a user whose role is
   not `admin`: 403 `forbidden`.
5. `GET` list: 200 `{items, page, limit, total, pages}` with the header `x-total-count`. Query: `page` (from 1), `limit` (1 to
   `maxLimit`, default `pageSize`, at most 100), `sort` (a field, `-` in front for descending), and any field name as an
   equality filter; anything else is 400 `bad_query`.
6. `GET` item 200; `POST` 201 (`created`) with `location`; `PUT` (all required fields, replaces the record) and `PATCH`
   (only the fields sent) 200; `DELETE` 204 (`removed`). An unknown id is 404 `not_found`.
7. The body of a write must be an object (400 `bad_request`) that fits the fields: otherwise 422 `validation` and
   `error.fields` `{field: message}` with the first message of each field. A field that is not declared is "is not allowed";
   `id` is "cannot be set".

Every error has the body `{error: {code, message}}`.

Authentication: `apikey` reads the header `header` (default `x-api-key`) and takes the keys of `keys` (a list or an object).
`bearer` has `POST login` (default `/login`) with `{username, password}` that gives 200 `{token}` (and `expiresIn` with
`ttl`), 400 for a body without the two, 401 `bad_credentials` for a wrong pair; `users` is `{name: password}` or
`{name: {password, role}}` (role `user` by default). The token goes in `Authorization: Bearer <token>`; it is valid for `ttl`
ms of the clock of the service (without `ttl` it does not end). A token is `tok_`, a text made from the number of logins so far, and the user name, so tokens are the same in every run.

### 10.3 Schemas

`validateSchema` and the validation of the fields know: `type` (`string`, `integer`, `number`, `boolean`, `object`, `array`,
`null`, or a list of them), `enum`, `minimum`, `maximum`, `minLength`, `maxLength` (in code points), `pattern` (a JavaScript
regular expression, not anchored), `required`, `properties`, `additionalProperties: false`, `items`, `minItems`, `maxItems`.
Other keywords are ignored. The messages are `must be <type>`, `must be one of <enum>`, `must be at least N`,
`must be at most N`, `must have at least N characters` / `items`, `must have at most N characters` / `items`,
`must match <pattern>`, `is required` and `is not allowed`. Paths are written `$.items[0].name`.

### 10.4 Not done

Real HTTP, redirects, cookies, content negotiation other than JSON, `HEAD` and `OPTIONS` (the client accepts the names, the
service answers 405), sessions of several users at once other than by several clients, and the record of requests as a
collection that is run in order (the tests are JavaScript, so a collection is a test).

## 11. Page model, web driver and virtual time

The module `web` is unit testing of a web application. There is no browser: the application is a model in plain
JavaScript, the file `src/app.js`, and `runtime/web.js` gives the tests a page object with the names of Playwright
(locators, actions, assertions that wait). A scenario is as `jest`: `files` has `src/app.js` (the model, not for the
student) and the test files, `task.mutants` change the model, the check is `web_test` (graded as `jest_suite`).

### 11.1 The model of an application

```js
const {h} = require('testlab/web');
module.exports = {
    title: 'Portal',            // a string or (state, app) => string; a route can have its own title
    baseUrl: 'http://localhost:3000',   // default; page.url() is baseUrl + path
    start: '/login',            // default '/'
    state: () => ({user: ''}),  // the state of one page load (a function, or JSON data)
    init: (state, app) => {},   // after every load
    routes: {
        '/login': (state, app) => h('main', {}, h('h1', {}, 'Sign in')),
        '/items/:id': {title: 'Item', enter: (state, app) => {}, view: (state, app) => h(...)},
    },
};
```

`h(tag, props, ...children)` makes an element; children are elements, texts, numbers, arrays (flattened) and `null`/`false`
(dropped). A page is a function of the state: after every event the page is drawn again. An unknown path shows a page
"Not Found". `enter` runs on every navigation to the route and may redirect with `app.goto()` (at most 10 redirects).

Props: `id`, `class`, `name`, `type`, `href`, `value`, `placeholder`, `for`, `role`, `aria-*`, `data-testid`, `title`, `alt`,
`hidden`, `disabled`, `readonly`, `checked`, `selected`, `style` (only `display: none` counts), `visible: false`, and the
handlers `onclick`, `oninput`, `onchange`, `onkeydown`, `onsubmit` as `(state, app, event) => ...`. A handler that returns
`false` or calls `event.preventDefault()` stops the default action. `event.values` of a submit holds the named fields of
the form; `event.value`, `event.checked` and `event.key` are the others.

`app` in handlers: `goto(path)`, `back()`, `after(ms, fn)` (a timer of virtual time, `fn(state, app)`), `cancel(id)`, `now()`,
`params`, `query`, `path` and `storage` (`getItem`, `setItem`, `removeItem`, `clear`; it survives `reload()` and `goto()`).

Form fields. A field with `bind: 'a.b'` reads and writes that path of the state. A field with `value` (or `checked`) and a
handler is *controlled*: the page does not keep what the student did, the handler has to change the state. Any other field
is kept by the page, until `goto()` or `reload()` (a full load: the state starts again, only `storage` stays).

### 11.2 The page

`launch(app)` gives a page at the start route. `goto(url)` (a path, or an address that begins with `baseUrl`; any other
address is "No network"), `reload()`, `goBack()`, `url()`, `title()`, `snapshot()` (the page as indented text, as in the
failure messages), `waitForURL`, `waitForTimeout(ms)`, `setDefaultTimeout(ms)` (5000 ms), `keyboard.press` and
`keyboard.type` (the element with the focus), `close()`. Actions and reads return promises, but the work is done at once;
a test that forgets `await` still does what it says.

Locators (lazy, they look again on every use): `locator(css)`, `getByRole(role, {name, exact, checked, disabled, level,
hidden})`, `getByText`, `getByLabel`, `getByPlaceholder`, `getByTestId`, and `first()`, `last()`, `nth(i)`, `filter({hasText,
hasNotText, has})`, and a locator inside a locator. A text matches as a substring without case, or as a whole with
`{exact: true}`, or as a regular expression. `getByText` finds the smallest element that has the text. Hidden elements are
not found by role.

The CSS selectors: tag, `#id`, `.class`, `[a]`, `[a=v]` (also `^=`, `$=`, `*=`, `~=`, `|=`), `:first-child`, `:last-child`,
`:nth-child(n)`, `:has-text("...")`, `:checked`, `:disabled`, `:enabled`, the combinators space and `>`, and lists with `,`.
Anything else is an error that says what is supported.

Roles: implicit from the tag (`button`, `link` for `a[href]`, `textbox`, `checkbox`, `radio`, `combobox`, `heading`, `list`,
`listitem`, `navigation`, `main`, `form`, `table`, `row`, `cell`, `img`, `dialog`, ...) or the `role` prop. The name: `aria-label`,
the label of a field (`label[for]` or a wrapping label), the text, `alt`, `value` of a button, `placeholder`, `title`.

### 11.3 Actions, strict mode, waiting

`click`, `dblclick`, `fill`, `clear`, `check`, `uncheck`, `selectOption`, `press`, `focus`, `waitFor({state})`.
Reads without waiting: `count`, `textContent`, `innerText`, `inputValue`, `getAttribute`, `allTextContents`, `isVisible`,
`isHidden`, `isEnabled`, `isDisabled`, `isChecked`, `all`.

An action needs one element (**strict mode**): a locator that finds several is an error with the elements listed. It waits
until the element is visible and enabled (and, for `fill`, editable), and gives up after the timeout with the page in the
message. A click on a checkbox or a radio changes it, on a link goes to its `href`, on a submit button submits the form;
`press('Enter')` in a field submits its form.

**Virtual time.** The page has a clock of its own, 0 at the start, that only moves when something waits. A wait runs the
timers of the application (`app.after`) that fall before the deadline; when none is left it jumps to the deadline and
gives up. Nothing waits in real time, so the tests are fast and the same on every run.

### 11.4 Assertions

On a locator: `toBeVisible`, `toBeHidden` (also when nothing is found), `toBeEnabled`, `toBeDisabled`, `toBeChecked`,
`toHaveCount`, `toHaveText` (the whole text, spaces normalised; an array for several elements), `toContainText`, `toHaveValue`,
`toHaveAttribute(name, value?)`, `toHaveClass`. On the page: `toHaveURL` (a path, a whole address or a regular expression),
`toHaveTitle`. Each takes `{timeout}` last. They retry in virtual time until they hold, and with `.not` until they stop
holding; the message after the timeout has what was found and the page as text.

### 11.5 Mutants and the exercises

A mutant is a change of `src/app.js` (find and replace), as in the other modules; the mutants worth having are a missing
validation, a wrong route, a wrong text, a count that is off, an element that stays hidden, a timer that is too long, a
guard that is missing. Ready exercises: `web-login`, `web-todo`, `web-wait`. Coverage is not shown (the model is data).

### 11.6 Not done

A real DOM and CSS (visibility is the props above, not the layout), `hover`, drag and drop, files, several pages or tabs,
dialogs, iframes, network requests of the application (the module `api` has the service), the accessibility tree of
Playwright (`toMatchAriaSnapshot`), traces. A page of WebLab as the application under test is left for later.

## 12. Load simulator and performance tests

The module `load` is the performance testing of a server. Nothing is measured on a real machine: the server is a model in
plain JavaScript, the file `src/system.js`, and `runtime/load.js` runs a plan of virtual users on it in virtual milliseconds.
A scenario is as `jest`: `files` has `src/system.js` (the model, not for the student) and the test files, `task.mutants`
change the model, the check is `load_find` (graded as `jest_suite`). The student writes performance requirements as tests
(`expect(result.p95).toBeLessThan(500)`) and the mutated servers, slower or smaller or without a cache, must fail them.
The built-in module is `testlab/load` with `simulate(system, plan)`, `capacity(system, plan, limits)` and `percentile(values, p)`.
The simulator is a model, not a measurement: it shows how a queue, a pool and a lock behave, not how fast a real server is.

### 12.1 The model of a server

```js
module.exports = {
    name: 'Shop',
    workers: 4,          // requests handled at the same time, 1 to 1000 (default 4)
    queue: 20,           // places to wait, 0 to 100000 (default 50); a request that finds the queue full is refused (503)
    timeout: 2000,       // ms after which a user gives up, status 0 (default 5000)
    errorRate: 0,        // 0 to 1: the share of requests that fail by themselves (500), default 0
    db: {connections: 2, indexMs: 2, scanRowsPerMs: 1000, fetchRowsPerMs: 2000},   // only if an endpoint uses the database
    endpoints: {
        '/home': {ms: 20, jitter: 5, cache: {hitRate: 0.8, ms: 2}},
        '/search': {ms: 5, db: {queries: 1, rows: 200000, indexed: true, returns: 20}},
        '/buy': {ms: 10, lock: {name: 'seats', ms: 40}},
    },
};
```

All times are whole milliseconds. A request is a list of stages that one worker does: a delay of `ms` (plus or minus `jitter`,
from the generator), then the database queries, then the lock. A request that hits the cache (`hitRate` is the chance, decided
by the generator) is only a delay of `cache.ms`. A query takes `indexMs` with an index, and without one the larger of `indexMs`
and `rows / scanRowsPerMs` (rounded up); every query also pays `returns / fetchRowsPerMs` to move its rows. The database has
`connections` places, and a query waits for a free one while its worker waits too. A lock is held by one request at a time
for `lock.ms`, in the order of arrival; the lock is not taken on a cache hit.

A request that arrives when every worker is busy waits in the queue (first come, first served), or is refused with 503 after
1 ms when the queue is full. A user gives up at `timeout` (status 0): a request that waited is taken out of the queue, one
that is already handled goes on and keeps its worker until it is done, but nobody waits for its answer.

### 12.2 The plan

```js
simulate(system, {users: 50, rampUp: 10, duration: 60, think: 1000, thinkJitter: 200, loops: 0, seed: 1,
    steps: ['/home', '/search']});
```

`users` (1 to 5000), `rampUp` seconds in which the users start evenly (the first at 0), `duration` seconds after which nobody
sends a new request (1 to 600; the answers on the way are still counted), `think` ms of rest after every answer (plus or
minus `thinkJitter`), `loops` rounds of the steps for each user (0 is until the end), `seed` for the generator
(`xorshift32`; the same system and plan always give the same result, in the browser and on the runner), `steps` the
addresses of one round, in order. More than 300000 requests, an unknown address and a wrong value are errors with a message.

### 12.3 The result

`requests`, `errors` (refused, timed out or failed; `errorRate` is their share from 0 to 1), `throughput` (successful answers
per second of the whole run), `mean`, `min`, `max`, `p50`, `p90`, `p95`, `p99` (the nearest rank; a refusal says nothing about
speed, so its 1 ms is left out of the times, but a timeout counts as `timeout` ms), `endpoints` (`requests`, `errors`, `mean`,
`p95` per address), `timeline` (per second: `t`, `users`, `throughput`, `errors`, `p95`, `busy`, `queued`), `utilization`
(`workers` and `db`: the mean share of the time they were busy), `maxBusy`, `maxQueue` and `duration` (seconds until the last
answer). Check the errors as well as the times: an overloaded server that refuses most requests answers the rest quickly.

`capacity(system, plan, {p95, p99, errorRate, from, to})` is the largest number of users, from 1 (or `from`) to `to`
(default 500), for which the run keeps the 95th percentile under `p95`, the 99th under `p99` and the error rate at or under
`errorRate` (default 0.01); 0 when even the smallest number is too much. It halves the range, so it needs the server to get no
better with more users.

### 12.4 Mutants and the exercises

A mutant is a change of `src/system.js`: fewer workers, a smaller queue, no cache, a missing index, fewer connections, a longer
lock, a slower endpoint. The tests that kill them state a limit: the time of a quiet server, the errors of a crowd, the
throughput that a lock allows, the capacity within a limit. Ready exercises: `load-shop` (workers, queue, capacity),
`load-db` (index, pool, large result), `load-lock` (cache, lock). The panel "Run a load test" runs a plan by hand and shows
the figures, the charts of the 95th percentile and of the responses by second, a table by address and by second, and the plan
as code. Coverage is not shown (the model is data).

### 12.5 Not done

Listeners and exports of a real load tool, timers other than the fixed think time, correlation of answers, steps that depend on
earlier answers, several server machines, a network between the user and the server, memory, CPU cores, a database with its own
tables and locks (a lock is a name of a resource), a real tool for the load of a database.

## 13. Documents

The module `document` is a form that the student fills in: a test case, a test plan, a bug report, a calculation on the testing
pyramid, cards that match terms with their meaning. Nothing is run; the answer is graded by `engine/docs` (the PHP twin is
`qtype_testlab\local\engine\docs`, tested with `tests/fixtures/docs-vectors.json`).

### 13.1 The task

`task = {kind, spec, fields}`. `kind` is `test_plan` (needs a field of type `steps`), `bug_report` (a `text`), `pyramid` (a
`number`) or `cards` (two or more fields, all `select`). `spec` is the text above the form. There are 1 to 16 fields with
different `id`s (like TL names: a lower case letter, then letters, digits and `_`, at most 32 characters), a `label` (1 to 200
characters), an optional `hint` and a `type`:

| Type | Keys | A response is right when |
|---|---|---|
| `text` | `min`, `any`, `forbid` | it is at least `min` characters (code points) and passes `any` and `forbid` |
| `steps` | `min` (default 2, at most 20), `max` (default 20, at most 30), `any`, `forbid`, `vague` | the lines are well formed (13.2) and pass `any` and `forbid` |
| `number` | `answer`, `tolerance` (default 0) | it is a whole number (up to 10 digits) within `tolerance` of `answer` |
| `select` | `options` (2 to 8), `answer` | it is the number of the option `answer`, counted from 0 |

`any` is a list of groups of words (at most 6 groups of 8 words): from every group at least one word must appear in the text.
`forbid` is a list of words that must not appear. Both are compared as lower case text and found anywhere in the response, so
`pass` is found in `password`; write the stem of a word on purpose. The response is a text for every field (the number of an
option as text for a `select`).

### 13.2 Steps

A step is a line `action | expected result`, split at the first `|`. Blank lines are skipped, the lines are counted after that.
A line is not well formed when the action or the result has fewer than 3 characters or there is no bar (`format`). A result
that is only one of the words of `vague` (default: etc, something, somehow, works, ok, fine, good, correct, correctly, as
expected, it works; compared as lower case, without final dots, exclamation marks and spaces) says nothing that can be checked
(`vague`). An action that equals an earlier one, in lower case with the spaces collapsed, is a `duplicate`. The number of steps
outside `min` to `max` is `count`.

### 13.3 The mark and the reasons

Every field is right or not; the mark is the share of the right fields (`passed / total`). A field that is not right gives its
reasons, in this order: `empty` (nothing is written, the only reason), `short` (`min`), `count`, `format`, `vague`,
`duplicate` (with `line`), `missing` (with the number of the `group`), `forbidden` (with the `word`), `wrong`, `notnumber`.
The report names every reason with the label of the field.

### 13.4 In a quiz

`qtype_testlab` has the checks `bug_report`, `test_plan`, `pyramid` and `cards`; each needs the `kind` of the same name. They
are graded on the server without a runner. The browser gets the form without `answer`, `tolerance`, `any`, `forbid` and
`vague`. A model solution is a JSON object with a text for each field and must get the full mark.

### 13.5 Not done

Fields that are lists of rows, a cause-effect check between fields (the severity that follows from the text), spelling, the
translation of labels and options of the ready exercises (they are in English in the scenario), saving a document as a file.
