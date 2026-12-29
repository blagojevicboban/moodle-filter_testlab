// This file is part of Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <http://www.gnu.org/licenses/>.

/**
 * The simulated web service: answers, authentication, rate limit, contract schemas and the grading of API tests.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {grade} from './harness.mjs';
import {PRESETS, presetById} from '../../amd/src/presets.js';
import {parseConfig} from '../../amd/src/schema.js';

const source = readFileSync(fileURLToPath(new URL('../../runtime/service.js', import.meta.url)), 'utf8');
const {createClient, validateSchema} = vm.runInNewContext(`${source}\ntestlabService;`);

const MODEL = {
    resources: {
        books: {
            path: '/books',
            pageSize: 2,
            fields: {
                title: {type: 'string', required: true, minLength: 1, maxLength: 5},
                year: {type: 'integer', minimum: 1450, maximum: 2100},
                tag: {type: 'string', enum: ['a', 'b']},
                code: {type: 'string', secret: true},
            },
            seed: [{id: 1, title: 'one', year: 1900, code: 'x'}, {id: 2, title: 'two'}, {id: 3, title: 'three'}],
        },
    },
};
// The answers come from another realm: compare them as plain data.
const plain = (value) => JSON.parse(JSON.stringify(value));
const asked = async(client, method, url, body, extra) => plain(await client[method](url, ...(body === undefined ? [] : [body]),
    ...(extra ? [extra] : [])));

test('reading: list, paging, filter, sort and an item', async() => {
    const client = createClient(MODEL);
    const page = await client.get('/books');
    assert.deepEqual([page.status, page.ok, page.headers['x-total-count']], [200, true, '3']);
    assert.deepEqual(plain(page.json()).items.map((item) => item.id), [1, 2]);
    assert.deepEqual([page.json().total, page.json().pages, page.time], [3, 2, 10]);
    assert.deepEqual(plain((await client.get('/books?page=2')).json().items.map((item) => item.id)), [3]);
    assert.deepEqual(plain((await client.get('/books', {query: {title: 'two'}})).json().items.map((item) => item.id)), [2]);
    assert.deepEqual(plain((await client.get('/books?sort=-id&limit=1')).json().items.map((item) => item.id)), [3]);
    const one = await client.get('/books/1');
    // A secret field is never sent.
    assert.deepEqual(plain(one.json()), {id: 1, title: 'one', year: 1900});
    assert.equal((await client.get('/books/9')).status, 404);
    assert.equal((await client.get('/books/x')).status, 404);
    assert.equal((await client.get('/nothing')).status, 404);
});

test('queries that make no sense are refused', async() => {
    const client = createClient(MODEL);
    for (const query of ['page=0', 'page=x', 'limit=0', 'limit=101', 'colour=red', 'sort=nothing']) {
        const res = await client.get(`/books?${query}`);
        assert.deepEqual([query, res.status, res.json().error.code], [query, 400, 'bad_query']);
    }
});

test('writing: create, replace, change, delete and what each answers', async() => {
    const client = createClient(MODEL);
    const made = await client.post('/books', {title: 'new', year: 2000});
    assert.deepEqual([made.status, made.headers.location, plain(made.json())], [201, '/books/4', {id: 4, title: 'new', year: 2000}]);
    assert.equal((await client.get('/books/4')).status, 200);
    const patched = await client.patch('/books/4', {year: 2001});
    assert.deepEqual(plain(patched.json()), {id: 4, title: 'new', year: 2001});
    const put = await client.put('/books/4', {title: 'put'});
    assert.deepEqual(plain(put.json()), {id: 4, title: 'put'});
    const gone = await client.delete('/books/4');
    assert.deepEqual([gone.status, gone.text, gone.headers['content-type'], gone.body], [204, '', undefined, undefined]);
    assert.equal((await client.delete('/books/4')).status, 404);
    assert.equal((await client.patch('/books/4', {year: 2000})).status, 404);
    // The state is the seed again after reset().
    client.reset();
    assert.equal((await client.get('/books')).json().total, 3);
});

test('validation: every rule has its own message', async() => {
    const client = createClient(MODEL);
    const fields = async(body) => plain((await client.post('/books', body)).json().error.fields);
    assert.deepEqual(await fields({}), {title: 'is required'});
    assert.deepEqual(await fields({title: ''}), {title: 'must have at least 1 characters'});
    assert.deepEqual(await fields({title: 'toolong'}), {title: 'must have at most 5 characters'});
    assert.deepEqual(await fields({title: 'a', year: 1449}), {year: 'must be at least 1450'});
    assert.deepEqual(await fields({title: 'a', year: 2101}), {year: 'must be at most 2100'});
    assert.deepEqual(await fields({title: 'a', year: 1900.5}), {year: 'must be integer'});
    assert.deepEqual(await fields({title: 'a', tag: 'c'}), {tag: 'must be one of ["a","b"]'});
    assert.deepEqual(await fields({title: 'a', other: 1}), {other: 'is not allowed'});
    assert.deepEqual(await fields({title: 'a', id: 7}), {id: 'cannot be set'});
    assert.equal((await client.post('/books', {title: 'a', year: 1450})).status, 201);
    assert.equal((await client.post('/books', {title: 'a', year: 2100})).status, 201);
    assert.equal((await client.post('/books', [1])).status, 400);
});

test('the body: text that is not JSON, and the methods a route does not know', async() => {
    const client = createClient(MODEL);
    assert.equal((await client.post('/books', 'title=a')).status, 415);
    assert.equal((await client.post('/books', '{bad', {headers: {'Content-Type': 'application/json'}})).status, 400);
    const put = await client.put('/books', {title: 'a'});
    assert.deepEqual([put.status, put.headers.allow], [405, 'GET, POST']);
    assert.deepEqual([(await client.post('/books/1', {title: 'a'})).headers.allow], ['GET, PUT, PATCH, DELETE']);
});

test('the client: variables, headers, environments and what it refuses', async() => {
    const model = {...MODEL, environments: {dev: {baseUrl: 'http://localhost:3000', vars: {id: 2}}}};
    const client = createClient(model, {env: 'dev'});
    assert.equal(plain((await client.get('http://localhost:3000/books/{{id}}')).json()).title, 'two');
    assert.equal((await client.get('/books/{{id}}')).url, '/books/2');
    await assert.rejects(client.get('http://example.com/books'), /No network/);
    await assert.rejects(client.get('/books/{{missing}}'), /not set/);
    await assert.rejects(client.get('books'), /must start with/);
    await assert.rejects(client.request({method: 'TRACE', url: '/'}), /Unknown method/);
    assert.throws(() => createClient(model, {env: 'prod'}), /no environment|There is no/i);
    assert.throws(() => createClient({}), /needs resources/);
    assert.equal(client.history.length, 2);
    assert.deepEqual(plain(client.history[0]), {method: 'GET', url: '/books/2', status: 200, time: 10});
});

const AUTH = {
    latency: 100,
    auth: {type: 'bearer', ttl: 1000, users: {ana: {password: 'p', role: 'admin'}, bo: {password: 'q'}}},
    rateLimit: {max: 3, window: 1000},
    resources: {notes: {path: '/notes', protect: ['POST', 'DELETE'], admin: ['DELETE'],
        fields: {text: {type: 'string', required: true}}, seed: [{id: 1, text: 'a'}]}},
};
const login = async(client, name, password) => (await client.post('/login', {username: name, password})).json().token;

test('bearer authentication: login, roles and the end of a token', async() => {
    const client = createClient({...AUTH, rateLimit: undefined});
    assert.equal((await client.post('/notes', {text: 'x'})).status, 401);
    const bad = await client.post('/login', {username: 'ana', password: 'no'});
    assert.deepEqual([bad.status, bad.json().error.code], [401, 'bad_credentials']);
    assert.equal((await client.post('/login', {username: 'ana'})).status, 400);
    assert.equal((await client.get('/login')).status, 405);
    const token = await login(client, 'bo', 'q');
    const headers = {Authorization: `Bearer ${token}`};
    assert.equal((await client.post('/notes', {text: 'x'}, {headers})).status, 201);
    assert.equal((await client.delete('/notes/1', {headers})).status, 403);
    client.reset();
    client.wait(1000);
    const admin = await login(client, 'ana', 'p');
    client.vars.token = admin;
    assert.equal((await client.delete('/notes/1', {headers: {Authorization: 'Bearer {{token}}'}})).status, 204);
    client.wait(5000);
    const late = await client.post('/notes', {text: 'x'}, {headers: {Authorization: `Bearer ${admin}`}});
    assert.deepEqual([late.status, late.json().error.code], [401, 'token_expired']);
});

test('rate limit: counted per window of the clock of the service', async() => {
    const client = createClient({...AUTH, latency: 10});
    const statuses = [];
    for (let i = 0; i < 5; i++) {
        statuses.push((await client.get('/notes')).status);
    }
    assert.deepEqual(statuses, [200, 200, 200, 429, 429]);
    const limited = await client.get('/notes');
    assert.deepEqual([limited.headers['retry-after'], limited.headers['x-ratelimit-remaining']], ['1', '0']);
    client.wait(1000);
    const fresh = await client.get('/notes');
    assert.deepEqual([fresh.status, fresh.headers['x-ratelimit-remaining']], [200, '2']);
});

test('api keys', async() => {
    const client = createClient({resources: AUTH.resources, auth: {type: 'apikey', header: 'X-Key', keys: ['k1']}});
    assert.equal((await client.post('/notes', {text: 'x'})).status, 401);
    assert.equal((await client.post('/notes', {text: 'x'}, {headers: {'x-key': 'bad'}})).status, 401);
    assert.equal((await client.post('/notes', {text: 'x'}, {headers: {'X-KEY': 'k1'}})).status, 201);
    assert.equal((await client.get('/notes')).status, 200);
});

test('the status codes and the location are part of the model', async() => {
    const client = createClient({...MODEL, created: 200, removed: 200, location: false});
    const made = await client.post('/books', {title: 'a'});
    assert.deepEqual([made.status, made.headers.location], [200, undefined]);
    assert.equal((await client.delete('/books/1')).status, 200);
});

test('the subset of JSON Schema', () => {
    const errors = (value, schema) => Array.from(validateSchema(value, schema), (e) => `${e.path} ${e.message}`);
    assert.deepEqual(errors(1, {type: 'integer'}), []);
    assert.deepEqual(errors(1.5, {type: 'integer'}), ['$ must be integer']);
    assert.deepEqual(errors('a', {type: ['integer', 'null']}), ['$ must be integer or null']);
    assert.deepEqual(errors(null, {type: ['integer', 'null']}), []);
    assert.deepEqual(errors({a: [1, 'x']}, {type: 'object', properties: {a: {type: 'array', items: {type: 'integer'}}}}),
        ['$.a[1] must be integer']);
    assert.deepEqual(errors({}, {required: ['a', 'b']}), ['$.a is required', '$.b is required']);
    assert.deepEqual(errors({a: 1, b: 2}, {properties: {a: {}}, additionalProperties: false}), ['$.b is not allowed']);
    assert.deepEqual(errors('abc', {pattern: '^[0-9]+$'}), ['$ must match ^[0-9]+$']);
    assert.deepEqual(errors([1], {minItems: 2}), ['$ must have at least 2 items']);
    assert.deepEqual(errors(5, {minimum: 6, maximum: 4}), ['$ must be at least 6', '$ must be at most 4']);
    assert.deepEqual(errors({a: 1}, {enum: [{a: 1}]}), []);
});

const run = (testSource, extra = {}) => {
    const preset = presetById('api-books');
    preset.files['tests/books.test.js'] = testSource;
    return grade('api_test', {...preset, ...extra}, {'tests/books.test.js': testSource});
};

const HEAD = "import model from '../src/service';\nimport {createClient} from 'testlab/api';\n"
    + 'const client = () => createClient(model);\n';

test('a test can use the client, the response and toMatchSchema', () => {
    const result = run(`${HEAD}
        test('list', async() => {
            const res = await client().get('/books');
            expect(res.status).toBe(200);
            expect(res.json()).toMatchSchema({type: 'object', required: ['items', 'total']});
            expect(res.body.items).toHaveLength(3);
            await expect(client().get('/books/9')).resolves.toMatchObject({status: 404});
        });
        test('the schema fails', async() => {
            const res = await client().get('/books/1');
            expect(res.json()).toMatchSchema({type: 'object', required: ['isbn']});
        });
    `, {task: {mutants: [{file: 'src/service.js', find: 'removed: 204', replace: 'removed: 200'}]}});
    assert.equal(result.reason, 'failing');
    const failed = result.report.tests.find((t) => t.status === 'fail');
    assert.match(failed.message, /toMatchSchema/);
    assert.match(failed.received, /\$\.isbn is required/);
});

const STRONG = `${HEAD}
describe('books', () => {
    test('list and paging', async() => {
        const res = await client().get('/books');
        expect(res.status).toBe(200);
        expect(res.json().total).toBe(3);
        expect(res.json().items).toHaveLength(3);
    });
    test('paging', async() => {
        const c = client();
        for (let i = 0; i < 4; i++) {
            await c.post('/books', {title: 'x' + i});
        }
        const res = await c.get('/books');
        expect(res.json().items).toHaveLength(5);
        expect(res.json().pages).toBe(2);
    });
    test('create', async() => {
        const res = await client().post('/books', {title: 'New', year: 2000});
        expect(res.status).toBe(201);
        expect(res.headers.location).toBe('/books/4');
    });
    test('title', async() => {
        const c = client();
        expect((await c.post('/books', {title: ''})).status).toBe(422);
        expect((await c.post('/books', {title: 'a'})).status).toBe(201);
    });
    test('year limits', async() => {
        const c = client();
        expect((await c.post('/books', {title: 'a', year: 1449})).status).toBe(422);
        expect((await c.post('/books', {title: 'a', year: 1450})).status).toBe(201);
    });
    test('genre', async() => {
        expect((await client().post('/books', {title: 'a', genre: 'comics'})).status).toBe(422);
    });
    test('delete', async() => {
        const c = client();
        expect((await c.delete('/books/1')).status).toBe(204);
        expect((await c.get('/books/1')).status).toBe(404);
    });
});
`;

test('strong API tests kill the mutants of the preset', () => {
    const result = run(STRONG);
    assert.deepEqual([result.check, result.reason, result.fraction, result.killed], ['api_test', '', 1, 7]);
});

test('weak API tests leave mutants alive', () => {
    const result = run(`${HEAD}
        test('list', async() => expect((await client().get('/books')).status).toBe(200));
        test('create', async() => expect((await client().post('/books', {title: 'a'})).ok).toBe(true));
    `);
    assert.equal(result.reason, '');
    assert.ok(result.fraction < 1 && result.killed < 3);
});

test('the presets of the module are valid and their starting tests do not get the full mark', () => {
    const presets = PRESETS.filter((p) => p.module === 'api');
    assert.deepEqual(presets.map((p) => p.preset),
        ['api-books', 'api-auth', 'api-contract', 'api-openapi', 'api-workflow', 'api-mock']);
    for (const preset of presets) {
        assert.deepEqual(parseConfig(JSON.stringify(preset)).errors, [], preset.preset);
        const result = grade('api_test', preset, {});
        assert.deepEqual([preset.preset, result.reason, result.fraction < 1], [preset.preset, '', true]);
    }
});

test('a scenario of the module api needs the model of the service', () => {
    const books = presetById('api-books');
    delete books.files['src/service.js'];
    assert.ok(parseConfig(JSON.stringify(books)).errors.includes('files'));
});

const solve = (id, testSource) => {
    const preset = presetById(id);
    const path = Object.keys(preset.files).find((file) => file.startsWith('tests/'));
    return grade('api_test', preset, {[path]: testSource});
};

test('the notes preset: a test suite that signs in kills its mutants', () => {
    const result = solve('api-auth', `import model from '../src/service';
import {createClient} from 'testlab/api';
const signed = async(name, password) => {
    const client = createClient(model);
    const res = await client.post('/login', {username: name, password});
    expect(res.status).toBe(200);
    client.setHeader('Authorization', 'Bearer ' + res.json().token);
    return client;
};
test('writing needs a login', async() => {
    const client = createClient(model);
    expect((await client.post('/notes', {text: 'x'})).status).toBe(401);
    expect((await client.get('/notes')).status).toBe(200);
});
test('wrong password', async() => {
    const client = createClient(model);
    expect((await client.post('/login', {username: 'marko', password: 'ana-pass'})).status).toBe(401);
    expect((await client.post('/login', {username: 'marko', password: 'marko-pass'})).status).toBe(200);
});
test('only an admin deletes', async() => {
    const user = await signed('marko', 'marko-pass');
    expect((await user.delete('/notes/1')).status).toBe(403);
    const admin = await signed('ana', 'ana-pass');
    expect((await admin.delete('/notes/1')).status).toBe(204);
});
test('the token ends', async() => {
    const client = await signed('ana', 'ana-pass');
    client.wait(59000);
    expect((await client.post('/notes', {text: 'x'})).status).toBe(201);
    client.wait(2000);
    const late = await client.post('/notes', {text: 'x'});
    expect(late.status).toBe(401);
    expect(late.json().error.code).toBe('token_expired');
});
test('rate limit', async() => {
    const client = createClient(model);
    const statuses = [];
    for (let i = 0; i < 6; i++) {
        statuses.push((await client.get('/notes')).status);
    }
    expect(statuses).toEqual([200, 200, 200, 200, 200, 429]);
    client.wait(1000);
    expect((await client.get('/notes')).status).toBe(200);
});
`);
    assert.deepEqual([result.reason, result.fraction, result.killed], ['', 1, 5]);
});

test('the shop preset: a contract test kills its mutants', () => {
    const result = solve('api-contract', `import model from '../src/service';
import {createClient} from 'testlab/api';
const schema = {type: 'object', required: ['id', 'name', 'price'], additionalProperties: false,
    properties: {id: {type: 'integer'}, name: {type: 'string'}, price: {type: 'integer', minimum: 1}}};
test('every product follows the contract', async() => {
    const client = createClient(model);
    const list = await client.get('/products');
    expect(list.json().items).toHaveLength(2);
    list.json().items.forEach((item) => expect(item).toMatchSchema(schema));
});
test('price limits', async() => {
    const client = createClient(model);
    expect((await client.post('/products', {name: 'a', price: 0})).status).toBe(422);
    expect((await client.post('/products', {name: 'a', price: 1})).status).toBe(201);
});
test('name length', async() => {
    const client = createClient(model);
    expect((await client.post('/products', {name: 'x'.repeat(41), price: 5})).status).toBe(422);
});
`);
    assert.deepEqual([result.reason, result.fraction, result.killed >= 3], ['', 1, true]);
});

test('the openapi, workflow and mock API presets kill their mutants', () => {
    const openapi = solve('api-openapi', `import model from '../src/service';
import {createClient} from 'testlab/api';
const schema = {type: 'object', required: ['id', 'title', 'priority', 'done'], additionalProperties: false,
    properties: {id: {type: 'integer'}, title: {type: 'string'}, priority: {type: 'string', enum: ['low', 'medium', 'high']},
        done: {type: 'boolean'}}};
test('contract and validation', async() => {
    const client = createClient(model);
    const list = await client.get('/api/v1/tasks');
    list.json().items.forEach((item) => expect(item).toMatchSchema(schema));
    expect((await client.post('/api/v1/tasks', {title: 'a', priority: 'low'})).status).toBe(422);
    expect((await client.post('/api/v1/tasks', {title: 'ok', priority: 'urgent'})).status).toBe(422);
});
`);
    assert.deepEqual([openapi.reason, openapi.fraction, openapi.killed], ['', 1, 4]);

    const workflow = solve('api-workflow', `import model from '../src/service';
import {createClient} from 'testlab/api';
test('protected routes and full CRUD flow', async() => {
    const anon = createClient(model, {env: 'dev'});
    expect((await anon.post('http://dev.local/items', {name: 'x', qty: 1})).status).toBe(401);
    const login = await anon.post('http://dev.local/login', {username: '{{user}}', password: '{{pass}}'});
    anon.vars.token = login.json().token;
    anon.setHeader('Authorization', 'Bearer {{token}}');
    const created = await anon.post('http://dev.local/items', {name: 'box', qty: 2});
    expect(created.status).toBe(201);
    const id = created.json().id;
    anon.clearHeaders();
    expect((await anon.delete('http://dev.local/items/' + id)).status).toBe(401);
    anon.setHeader('Authorization', 'Bearer {{token}}');
    expect((await anon.delete('http://dev.local/items/' + id)).status).toBe(204);
});
`);
    assert.deepEqual([workflow.reason, workflow.fraction, workflow.killed], ['', 1, 4]);

    const mock = solve('api-mock', `import model from '../src/service';
import {createClient} from 'testlab/api';
test('api key, validation and rate limit', async() => {
    const client = createClient(model);
    expect((await client.post('/payments', {amount: 10, currency: 'EUR'})).status).toBe(401);
    const h = {headers: {'X-API-Key': 'pay-key-1'}};
    expect((await client.post('/payments', {amount: 0, currency: 'EUR'}, h)).status).toBe(422);
    expect((await client.post('/payments', {amount: 10, currency: 'GBP'}, h)).status).toBe(422);
    expect((await client.post('/payments', {amount: 10, currency: 'EUR'}, h)).status).toBe(201);
    expect((await client.post('/payments', {amount: 10, currency: 'EUR'}, h)).status).toBe(429);
});
`);
    assert.deepEqual([mock.reason, mock.fraction, mock.killed], ['', 1, 4]);
});
