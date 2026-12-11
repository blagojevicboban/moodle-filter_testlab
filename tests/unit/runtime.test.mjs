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
 * The mini test framework and the module transform.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {run} from './harness.mjs';

const outcome = (report) => ({passed: report.passed, failed: report.failed, errors: report.errors,
    messages: report.tests.filter((t) => t.status === 'fail').map((t) => `${t.name}: ${t.message}`)});
const clean = (report, passed) => assert.deepEqual(outcome(report), {passed, failed: 0, errors: [], messages: []});

test('matchers', () => {
    clean(run(`
        test('values', () => {
            expect(1 + 2).toBe(3);
            expect({a: [1, {b: 2}], u: undefined}).toEqual({a: [1, {b: 2}]});
            expect({u: undefined}).not.toStrictEqual({});
            expect(0.1 + 0.2).toBeCloseTo(0.3);
            expect(5).toBeGreaterThan(4);
            expect(5).toBeLessThanOrEqual(5);
            expect(null).toBeNull();
            expect(undefined).toBeUndefined();
            expect(0).toBeDefined();
            expect(NaN).toBeNaN();
            expect('').toBeFalsy();
            expect([]).toBeTruthy();
            expect('hello').toMatch(/ell/);
            expect('hello').toContain('ell');
            expect([1, 2]).toContain(2);
            expect([{a: 1}]).toContainEqual({a: 1});
            expect([1, 2]).toHaveLength(2);
            expect({a: {b: 1}}).toHaveProperty('a.b', 1);
            expect({a: 1, b: 2}).toMatchObject({a: 1});
            expect(new TypeError('x')).toBeInstanceOf(Error);
            expect(() => { throw new RangeError('too big'); }).toThrow('big');
            expect(() => { throw new RangeError('too big'); }).toThrow(RangeError);
            expect(() => 1).not.toThrow();
            expect(new Map([[1, 2]])).toEqual(new Map([[1, 2]]));
            expect({id: 7, at: new Date()}).toEqual({id: expect.any(Number), at: expect.anything()});
        });
        test('promises', async () => {
            await expect(Promise.resolve(1)).resolves.toBe(1);
            await expect(Promise.reject(new Error('no'))).rejects.toThrow('no');
        });
    `), 2);
});

test('failures say what was expected and received', () => {
    const report = run(`
        test('number', () => expect(0.1 + 0.2).toBe(0.3));
        test('not', () => expect(1).not.toBe(1));
        test('boom', () => { throw new Error('boom'); });
        test('late', () => { expect(Promise.resolve(2)).resolves.toBe(1); });
        test('never', () => new Promise(() => {}));
        test('count', () => { expect.assertions(2); expect(1).toBe(1); });
    `);
    assert.equal(report.failed, 6);
    assert.deepEqual(report.tests[0], {file: 'tests/a.test.js', name: 'number', status: 'fail', assertions: 1,
        message: 'toBe: expected 0.3, received 0.30000000000000004', expected: '0.3', received: '0.30000000000000004'});
    assert.match(report.tests[1].message, /^not\.toBe: expected not 1/);
    assert.equal(report.tests[2].message, 'Error: boom');
    assert.match(report.tests[3].message, /^toBe: expected 1, received 2/);
    assert.match(report.tests[4].message, /never settled/);
    assert.match(report.tests[5].message, /Expected 2 assertions, 1 were made/);
});

test('describe, hooks, each, only and skip', () => {
    const report = run(`
        const log = [];
        beforeAll(() => log.push('A'));
        afterAll(() => console.log(log.join('')));
        describe('outer', () => {
            beforeEach(() => log.push('b'));
            afterEach(() => log.push('a'));
            test.each([[1, 2, 3], [2, 2, 4]])('%i + %i = %i', (a, b, sum) => expect(a + b).toBe(sum));
            test.each([{n: 'x'}])('row $n', (row) => expect(row.n).toBe('x'));
            it.skip('later', () => {});
            test.todo('someday');
        });
    `);
    clean(report, 3);
    assert.deepEqual(report.tests.map((t) => t.name),
        ['outer > 1 + 2 = 3', 'outer > 2 + 2 = 4', 'outer > row x', 'outer > later', 'outer > someday']);
    assert.equal(report.skipped, 2);
    assert.equal(report.skip, true);
    assert.deepEqual(report.logs, ['Abababa']);
    const only = run(`test('a', () => {}); test.only('b', () => {});`);
    assert.deepEqual([only.passed, only.skipped, only.only], [1, 1, true]);
});

const API = `
export const load = async (id) => { throw new Error('no network'); };
export default function version() { return 1; }
export const config = {retries: 2};
`;
const USER = `
import version, {load, config} from './api';
export async function greet(id) {
    const user = await load(id);
    return {text: 'Hi ' + user.name, version: version(), config};
}
export const shadow = (load) => load + 1;
`;
const modules = {'src/api.js': API, 'src/user.js': USER};

test('mock functions', () => {
    clean(run(`
        test('fn', () => {
            const f = jest.fn((x) => x * 2);
            f.mockReturnValueOnce(1);
            expect(f(5)).toBe(1);
            expect(f(5)).toBe(10);
            expect(f).toHaveBeenCalledTimes(2);
            expect(f).toHaveBeenCalledWith(5);
            expect(f).toHaveBeenLastCalledWith(5);
            expect(f).toHaveBeenNthCalledWith(1, 5);
            expect(f.mock.calls).toEqual([[5], [5]]);
            f.mockClear();
            expect(f).not.toHaveBeenCalled();
        });
        test('resolved', async () => {
            await expect(jest.fn().mockResolvedValue(3)()).resolves.toBe(3);
        });
    `), 2);
});

test('jest.mock replaces a dependency of the code under test', () => {
    clean(run(`
        import {greet, shadow} from '../src/user';
        import {load} from '../src/api';
        jest.mock('../src/api');
        test('mocked', async () => {
            load.mockResolvedValue({name: 'Ana'});
            await expect(greet(7)).resolves.toEqual({text: 'Hi Ana', version: undefined, config: {retries: 2}});
            expect(load).toHaveBeenCalledWith(7);
            expect(shadow(1)).toBe(2);
        });
    `, modules), 1);
    clean(run(`
        import {greet} from '../src/user';
        jest.mock('../src/api', () => ({load: jest.fn(async () => ({name: 'Bo'})), __esModule: true, default: () => 9}));
        test('factory', async () => expect((await greet()).text + (await greet()).version).toBe('Hi Bo9'));
    `, modules), 1);
});

test('jest.spyOn on a namespace import reaches the importing module', () => {
    clean(run(`
        import * as api from '../src/api';
        import {greet} from '../src/user';
        test('spy', async () => {
            const spy = jest.spyOn(api, 'load').mockResolvedValue({name: 'Cy'});
            expect((await greet(1)).text).toBe('Hi Cy');
            spy.mockRestore();
            await expect(greet(1)).rejects.toThrow('no network');
        });
    `, modules), 1);
});

test('CommonJS, re-exports and default exports', () => {
    clean(run(`
        const old = require('../src/old');
        import Cart, {add as plus, PI, total} from '../src/index';
        test('forms', () => {
            expect(old.twice(2)).toBe(4);
            expect(new Cart().items).toEqual([]);
            expect(plus(1, 2) + PI).toBe(6);
            expect({total}).toEqual({total: 0});
        });
    `, {
        'src/old.js': 'module.exports = {twice: (n) => n * 2};',
        'src/math.js': 'export const add = (a, b) => a + b; export const PI = 3; const total = 0; export {total};',
        'src/cart.js': 'export default class Cart { constructor() { this.items = []; } }',
        'src/index.js': 'export * from \'./math\'; export {default} from \'./cart\';',
    }), 1);
});

test('virtual time', () => {
    const src = {'src/timer.js': `
        export const later = (fn) => setTimeout(fn, 5000);
        export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
        export const debounce = (fn, ms) => { let id; return (x) => { clearTimeout(id); id = setTimeout(() => fn(x), ms); }; };
        export const stamp = () => Date.now();
    `};
    clean(run(`
        import {later, sleep, debounce, stamp} from '../src/timer';
        test('fake timers', () => {
            jest.useFakeTimers();
            const fn = jest.fn();
            later(fn);
            jest.advanceTimersByTime(4999);
            expect(fn).not.toHaveBeenCalled();
            jest.advanceTimersByTime(1);
            expect(fn).toHaveBeenCalled();
            const g = jest.fn();
            const d = debounce(g, 100);
            d(1);
            d(2);
            jest.runAllTimers();
            expect(g.mock.calls).toEqual([[2]]);
        });
        test('real timers run by themselves', async () => {
            jest.useRealTimers();
            const before = stamp();
            await sleep(60000);
            expect(stamp() - before).toBe(60000);
        });
        test('system time', () => {
            jest.setSystemTime(new Date('2030-05-01T00:00:00Z'));
            expect(new Date().getUTCFullYear()).toBe(2030);
        });
    `, src), 3);
});

test('errors of the files are reported', () => {
    assert.match(run('test(', {}).errors[0].message, /^SyntaxError/);
    assert.match(run('import x from "../src/none"; test("a", () => {});').errors[0].message, /Cannot find module/);
    assert.match(run('const fs = require("fs");').errors[0].message, /only the files of the exercise/);
    assert.match(run('test("a", () => {});', {'src/a.js': 'export const f = () => import("fs");'}).errors[0].message,
        /not supported/);
});

test('the same random numbers on every run', () => {
    const one = run('test("r", () => console.log(Math.random(), Date.now()));');
    assert.deepEqual(one.logs, run('test("r", () => console.log(Math.random(), Date.now()));').logs);
});

test('classes of a program keep their own names and messages', () => {
    clean(run(`
        import {Bad} from '../src/bad';
        test('error', () => {
            const e = new Bad('m');
            expect(e.name).toBe('Bad');
            const plain = {};
            plain.toString = () => 'p';
            plain.name = 'n';
            expect(String(plain) + plain.name).toBe('pn');
            expect(() => { throw e; }).toThrow(Bad);
        });
    `, {'src/bad.js': 'export class Bad extends Error { constructor(m) { super(m); this.name = \'Bad\'; } }'}), 1);
});
