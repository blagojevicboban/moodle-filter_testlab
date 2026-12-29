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
 * The load simulator: queues, refusals, timeouts, cache, database, locks, capacity and the grading of load tests.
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

const source = readFileSync(fileURLToPath(new URL('../../runtime/load.js', import.meta.url)), 'utf8');
const {simulate, capacity, percentile} = vm.runInNewContext(`${source}\ntestlabLoad;`);
// The results come from another realm: compare them as plain data.
const plain = (value) => JSON.parse(JSON.stringify(value));
const run = (system, plan) => plain(simulate(system, plan));

const ONE = {workers: 1, queue: 2, timeout: 1000, endpoints: {'/a': {ms: 100}}};

test('one user: every request takes the time of the endpoint', () => {
    const result = run(ONE, {users: 1, duration: 10, think: 900, steps: ['/a']});
    assert.deepEqual([result.requests, result.errors, result.p50, result.p95, result.max], [10, 0, 100, 100, 100]);
    assert.equal(result.throughput, 1.1);
    assert.deepEqual(result.utilization, {workers: 0.11, db: 0});
});

test('the same model and plan give the same numbers', () => {
    const system = {workers: 3, queue: 5, endpoints: {'/a': {ms: 30, jitter: 20, cache: {hitRate: 0.5, ms: 2}}}};
    const plan = {users: 20, rampUp: 3, duration: 8, think: 100, thinkJitter: 50, steps: ['/a'], seed: 7};
    assert.deepEqual(run(system, plan), run(system, plan));
    assert.notDeepEqual(run(system, plan).timeline, run(system, {...plan, seed: 8}).timeline);
});

test('a full waiting room refuses, and a refusal is an error but not a time', () => {
    const result = run(ONE, {users: 10, duration: 1, think: 5000, steps: ['/a']});
    // One user is served, two wait (the first one ends at 100, the second at 200, the third at 300), seven are refused.
    assert.deepEqual([result.requests, result.errors, result.errorRate], [10, 7, 0.7]);
    assert.deepEqual([result.p50, result.max, result.maxQueue], [200, 300, 2]);
    assert.equal(result.endpoints['/a'].errors, 7);
});

test('a user gives up at the timeout, and the server still does the work', () => {
    const system = {workers: 1, queue: 10, timeout: 150, endpoints: {'/a': {ms: 100}}};
    const result = run(system, {users: 3, duration: 1, think: 5000, steps: ['/a']});
    // The first answer is at 100; the second would be at 200 but the user left at 150; the third left too.
    assert.deepEqual([result.requests, result.errors, result.max], [3, 2, 150]);
    assert.equal(result.utilization.workers > 0.5, true);
});

test('ramp-up starts the users one after another', () => {
    const result = run(ONE, {users: 4, rampUp: 4, duration: 4, think: 5000, steps: ['/a']});
    assert.deepEqual(result.timeline.map((row) => row.users), [1, 2, 3, 4]);
    assert.deepEqual(result.timeline.map((row) => row.throughput), [1, 1, 1, 1]);
});

test('loops end the user after a number of rounds of the steps', () => {
    const system = {endpoints: {'/a': {ms: 10}, '/b': {ms: 10}}};
    const result = run(system, {users: 2, duration: 60, think: 0, loops: 3, steps: ['/a', '/b']});
    assert.equal(result.requests, 12);
    assert.deepEqual([result.endpoints['/a'].requests, result.endpoints['/b'].requests], [6, 6]);
});

test('the cache answers a share of the requests fast', () => {
    const cached = {endpoints: {'/a': {ms: 100, cache: {hitRate: 0.75, ms: 5}}}};
    const result = run(cached, {users: 1, duration: 200, think: 100, steps: ['/a']});
    const hits = result.requests * 0.75;
    assert.ok(result.mean < 100 * 0.5, `mean ${result.mean}`);
    assert.ok(result.p50 === 5 && result.p99 === 100 && hits > 0);
    assert.equal(run({endpoints: {'/a': {ms: 100, cache: {hitRate: 1, ms: 5}}}}, {users: 1, duration: 5, steps: ['/a']}).max, 5);
});

test('the database: a scan reads every row, an index does not, the pool limits the queries', () => {
    const db = {connections: 1, indexMs: 2, scanRowsPerMs: 1000, fetchRowsPerMs: 100};
    const model = (query) => ({workers: 10, queue: 10, timeout: 100000, db, endpoints: {'/q': {ms: 0, db: query}}});
    const one = (query) => run(model(query), {users: 1, duration: 1, think: 5000, steps: ['/q']}).max;
    assert.equal(one({rows: 5000, indexed: false, returns: 100}), 5 + 1);
    assert.equal(one({rows: 5000, indexed: true, returns: 100}), 2 + 1);
    assert.equal(one({rows: 5000, indexed: false, returns: 100, queries: 3}), 18);
    assert.equal(one({rows: 1, indexed: false, returns: 0}), 2);
    // Two users with one connection: the second waits for the first.
    const two = run(model({rows: 5000, indexed: true, returns: 0}), {users: 2, duration: 1, think: 5000, steps: ['/q']});
    assert.deepEqual([two.p50, two.max, two.utilization.db], [2, 4, 1]);
});

test('a lock lets one request at a time through', () => {
    const system = {workers: 8, queue: 8, timeout: 100000, endpoints: {'/buy': {ms: 0, lock: {name: 'seats', ms: 50}}}};
    const result = run(system, {users: 4, duration: 1, think: 5000, steps: ['/buy']});
    assert.deepEqual([result.p50, result.max], [100, 200]);
});

test('capacity is the most users within the limits', () => {
    const system = {workers: 2, queue: 5, timeout: 1000, endpoints: {'/a': {ms: 100}}};
    const plan = {duration: 5, think: 200, steps: ['/a']};
    const limits = {p95: 400, errorRate: 0, to: 100};
    const best = capacity(system, plan, limits);
    const within = (users) => {
        const result = run(system, {...plan, users});
        return result.p95 <= 400 && result.errorRate === 0;
    };
    assert.deepEqual([within(best), within(best + 1)], [true, false]);
    assert.equal(capacity(system, plan, {p95: 1, from: 1, to: 5}), 0);
    assert.equal(capacity({workers: 50, endpoints: {'/a': {ms: 1}}}, {duration: 5, think: 1000, steps: ['/a']}, {to: 40}), 40);
});

test('percentile uses the nearest rank', () => {
    assert.deepEqual([percentile([5, 1, 3, 2, 4], 50), percentile([5, 1, 3, 2, 4], 100), percentile([5, 1, 3, 2, 4], 0),
        percentile([], 95)], [3, 5, 1, 0]);
});

test('a wrong model or plan is a clear error', () => {
    const bad = (system, plan, text) => assert.throws(() => simulate(system, plan), (e) => e.message.includes(text), text);
    const plan = {users: 1, steps: ['/a']};
    bad({endpoints: {}}, plan, 'at least one endpoint');
    bad({workers: 0, endpoints: {'/a': {}}}, plan, 'system.workers');
    bad({endpoints: {'/a': {db: {}}}}, plan, 'has no db');
    bad({endpoints: {'/a': {cache: {hitRate: 2}}}}, plan, 'hitRate');
    bad({endpoints: {'/a': {lock: {ms: 1}}}}, plan, 'needs a name');
    bad({endpoints: {'/a': {}}}, {users: 0, steps: ['/a']}, 'plan.users');
    bad({endpoints: {'/a': {}}}, {users: 1, steps: ['/b']}, 'no endpoint /b');
    bad({endpoints: {'/a': {}}}, {users: 1, steps: []}, 'plan.steps');
    bad({endpoints: {'/a': {}}}, {users: 1, rampUp: 40, duration: 30, steps: ['/a']}, 'rampUp');
    bad({endpoints: {'/a': {ms: 1}}}, {users: 5000, duration: 600, think: 0, steps: ['/a']}, 'more than');
});

const solve = (id, testSource) => {
    const preset = presetById(id);
    const path = Object.keys(preset.files).find((file) => file.startsWith('tests/'));
    return grade('load_find', preset, {[path]: testSource});
};

test('the presets of the module are valid and their starting tests do not get the full mark', () => {
    const presets = PRESETS.filter((p) => p.module === 'load');
    assert.deepEqual(presets.map((p) => p.preset), ['load-shop', 'load-db', 'load-lock', 'load-db-bench']);
    for (const preset of presets) {
        assert.deepEqual(parseConfig(JSON.stringify(preset)).errors, [], preset.preset);
        const result = grade('load_find', preset, {});
        assert.deepEqual([preset.preset, result.reason, result.fraction < 1], [preset.preset, '', true]);
    }
});

test('a scenario of the module load needs the model of the server', () => {
    const shop = presetById('load-shop');
    delete shop.files['src/system.js'];
    assert.ok(parseConfig(JSON.stringify(shop)).errors.includes('files'));
});

test('the shop preset: tests of the crowd kill its mutants', () => {
    const result = solve('load-shop', `import system from '../src/system';
import {simulate, capacity} from 'testlab/load';
const steps = ['/home', '/product', '/cart'];
test('a few users get a quick answer', () => {
    const result = simulate(system, {users: 5, duration: 20, think: 1000, steps});
    expect(result.errors).toBe(0);
    expect(result.p95).toBeLessThan(120);
    expect(result.p95).toBeGreaterThan(40);
});
test('the slowest address', () => {
    const result = simulate(system, {users: 3, duration: 20, think: 1000, steps});
    expect(result.endpoints['/cart'].p95).toBeLessThan(90);
    expect(result.endpoints['/product'].p95).toBeLessThan(70);
});
test('a crowd is refused, not kept waiting for ever', () => {
    const result = simulate(system, {users: 200, duration: 20, think: 500, steps});
    expect(result.errorRate).toBeGreaterThan(0.3);
    expect(result.p95).toBeLessThan(600);
    expect(result.maxQueue).toBe(20);
});
test('the capacity within 500 ms', () => {
    const users = capacity(system, {rampUp: 5, duration: 30, think: 500, steps}, {p95: 500, errorRate: 0.01, to: 300});
    expect(users).toBeGreaterThan(50);
    expect(users).toBeLessThan(100);
});
test('the cache helps the home page', () => {
    const result = simulate(system, {users: 3, duration: 20, think: 1000, steps: ['/home']});
    expect(result.mean).toBeLessThan(15);
});
`);
    assert.deepEqual([result.reason, result.fraction, result.killed], ['', 1, 6]);
});

test('the catalogue preset: tests of the database kill its mutants', () => {
    const result = solve('load-db', `import system from '../src/system';
import {simulate} from 'testlab/load';
const asked = (url) => simulate(system, {users: 2, duration: 20, think: 1000, steps: [url]});
test('a search is quick', () => {
    const result = asked('/search');
    expect(result.errors).toBe(0);
    expect(result.p95).toBeLessThan(15);
    expect(result.p95).toBeGreaterThan(5);
});
test('the export has a very large result', () => {
    expect(asked('/export').p95).toBeGreaterThan(15);
    expect(asked('/export').p95).toBeLessThan(40);
});
test('a book takes two queries and two users share the connections', () => {
    expect(asked('/book').p95).toBeLessThan(13);
    expect(asked('/book').p95).toBeGreaterThan(8);
});
`);
    assert.deepEqual([result.reason, result.fraction, result.killed], ['', 1, 6]);
});

test('the tickets preset: tests of the lock kill its mutants', () => {
    const result = solve('load-lock', `import system from '../src/system';
import {simulate} from 'testlab/load';
test('the cache helps the event page', () => {
    const result = simulate(system, {users: 30, duration: 20, think: 500, steps: ['/event']});
    expect(result.errors).toBe(0);
    expect(result.mean).toBeLessThan(6);
});
test('one purchase takes the time of the lock', () => {
    const result = simulate(system, {users: 1, duration: 20, think: 500, steps: ['/buy']});
    expect(result.p95).toBeGreaterThan(45);
    expect(result.p95).toBeLessThan(60);
});
test('fifty buyers do not break the server, but the lock is the ceiling', () => {
    const result = simulate(system, {users: 50, duration: 20, think: 200, steps: ['/buy']});
    expect(result.errors).toBe(0);
    expect(result.throughput).toBeGreaterThan(22);
    expect(result.throughput).toBeLessThan(26);
});
`);
    assert.deepEqual([result.reason, result.fraction, result.killed], ['', 1, 6]);
});

test('the db benchmark preset: OLTP vs OLAP tests kill its mutants', () => {
    const result = solve('load-db-bench', `import system from '../src/system';
import {simulate} from 'testlab/load';
test('OLTP is fast and indexed', () => {
    const res = simulate(system, {users: 4, duration: 15, think: 500, steps: ['/oltp']});
    expect(res.errors).toBe(0);
    expect(res.p95).toBeLessThan(15);
});
test('OLAP scan stays within budget and pool handles concurrency', () => {
    const olap = simulate(system, {users: 4, duration: 15, think: 300, steps: ['/olap']});
    expect(olap.p95).toBeGreaterThan(40);
    expect(olap.p95).toBeLessThan(100);
});
`);
    assert.deepEqual([result.reason, result.fraction, result.killed], ['', 1, 4]);
});

test('the share of the time that the workers and the connections are busy', () => {
    const db = {connections: 2, indexMs: 10, scanRowsPerMs: 1000, fetchRowsPerMs: 1000};
    const system = {workers: 4, queue: 4, db, endpoints: {'/q': {ms: 0, db: {indexed: true, returns: 0}}}};
    const result = run(system, {users: 1, duration: 4, think: 90, steps: ['/q']});
    // 40 requests of 10 ms in 3910 ms: a tenth of one connection of two, a tenth of one worker of four, less the final wait.
    assert.deepEqual([result.utilization.db, result.utilization.workers], [0.051, 0.026]);
});
