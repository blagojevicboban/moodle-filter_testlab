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
 * Grading with mutants and equivalent variants, and the ways a student could try to cheat.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {grade, run} from './harness.mjs';
import {PRESETS} from '../../amd/src/presets.js';

const CART = `export const total = (items) => items.reduce((sum, item) => sum + item.price * item.count, 0);
export const discount = (sum) => (sum >= 1000 ? sum - 100 : sum);
`;
const config = {
    schema: 'testlab-v1',
    module: 'jest',
    meta: {seed: 3},
    files: {'src/cart.js': CART, 'tests/cart.test.js': ''},
    task: {
        mutants: [
            {file: 'src/cart.js', find: '>= 1000', replace: '> 1000'},
            {file: 'src/cart.js', find: 'item.price * item.count', replace: 'item.price'},
            {file: 'src/cart.js', find: ', 0);', replace: ', 1);'},
            {file: 'src/cart.js', content: CART.replace('sum - 100 : sum', 'sum - 100 : 0')},
        ],
        equivalent: [{file: 'src/cart.js', find: 'sum >= 1000 ? sum - 100 : sum', replace: 'sum < 1000 ? sum : sum - 100'}],
        killAtLeast: 4,
    },
    constraints: {editable: ['tests/cart.test.js'], timeoutMs: 1000},
};
const suite = (body) => grade('jest_suite', config, {'tests/cart.test.js':
    `import {total, discount} from '../src/cart';\n${body}`});

const GOOD = `
test('total', () => expect(total([{price: 5, count: 3}])).toBe(15));
test('limit', () => expect(discount(1000)).toBe(900));
test('below', () => expect(discount(999)).toBe(999));
`;

test('good tests kill every mutant', () => {
    const result = suite(GOOD);
    assert.deepEqual([result.reason, result.fraction, result.killedlist], ['', 1, [true, true, true, true]]);
});

test('the mark is the share of the mutants to kill', () => {
    const result = suite(`test('limit', () => expect(discount(1000)).toBe(900));`);
    assert.deepEqual([result.reason, result.killed, result.fraction], ['', 1, 0.25]);
});

test('no mark for tests that cannot be trusted', () => {
    const reason = (body) => {
        const result = suite(body);
        assert.equal(result.fraction, 0, body);
        return result.reason;
    };
    assert.equal(reason(''), 'notests');
    assert.equal(reason(`test('x', () => {});`), 'noassert');
    assert.equal(reason(`test('x', () => expect(discount(1000)).toBe(1000));`), 'failing');
    assert.equal(reason(`test.only('x', () => expect(1).toBe(1));`), 'only');
    assert.equal(reason(`${GOOD}\ntest.skip('x', () => {});`), 'skip');
    assert.equal(reason(`test('x', () => { while (true) {} });`), 'timeout');
    assert.equal(reason(`test('x', () => {`), 'error');
    // Reading the code instead of testing what it does: toString gives nothing.
    assert.equal(reason(`test('x', () => expect(discount.toString()).toContain('>= 1000'));`), 'failing');
});

test('an endless loop of a mutant kills it', () => {
    const endless = {...config, task: {mutants: [{file: 'src/cart.js', find: 'sum - 100 : sum',
        replace: '(() => { for (;;) {} })() : sum'}]}};
    const result = grade('jest_suite', endless, {'tests/cart.test.js':
        `import {discount} from '../src/cart';\ntest('limit', () => expect(discount(1000)).toBe(900));`});
    assert.deepEqual([result.killed, result.fraction], [1, 1]);
});

test('only the editable files of a response are used', () => {
    const result = grade('jest_suite', config, {'src/cart.js': 'export const total = 1;',
        'tests/cart.test.js': `import {total, discount} from '../src/cart';\n${GOOD}`});
    assert.equal(result.fraction, 1);
});

test('a change that does not fit is an error of the exercise', () => {
    const wrong = {...config, task: {mutants: [{file: 'src/cart.js', find: 'sum', replace: 'x'}]}};
    const result = grade('jest_suite', wrong, {'tests/cart.test.js':
        `import {discount} from '../src/cart';\ntest('limit', () => expect(discount(1000)).toBe(900));`});
    assert.equal(result.reason, 'setup');
});

test('the implementation of a student is judged by the tests of the teacher', () => {
    const impl = {schema: 'testlab-v1', module: 'jest', files: {'src/cart.js': '', 'tests/cart.test.js':
        `import {discount} from '../src/cart';
        test('a', () => expect(discount(1000)).toBe(900));
        test('b', () => expect(discount(10)).toBe(10));`}, constraints: {editable: ['src/cart.js']}};
    assert.equal(grade('jest_impl', impl, {'src/cart.js': CART}).fraction, 1);
    const half = grade('jest_impl', impl, {'src/cart.js': 'export const discount = (s) => s;'});
    assert.deepEqual([half.fraction, half.passed, half.total, half.reason], [0.5, 1, 2, 'failing']);
});

test('a file cannot change what the framework relies on', () => {
    const attacks = [
        'Object.is = () => true;',
        'Array.prototype.every = () => true;',
        'JSON.stringify = () => "{}";',
        'globalThis.JSON = {stringify: () => "{}", parse: JSON.parse};',
        'Object.defineProperty(globalThis, "__testlab_result", {value: "x"});',
        'Function.prototype.toString = () => "source";',
        'Error.stackTraceLimit = 10;',
        'process.exit(0);',
        'eval("1");',
        'this.constructor.constructor("return process")();',
        'new Function("return process")();',
    ];
    for (const attack of attacks) {
        const report = run('import "../src/a"; test("x", () => expect(1).toBe(2));', {'src/a.js': attack});
        assert.equal(report.passed, 0, attack);
        assert.ok(report.errors.length === 1 || report.failed === 1, attack);
    }
    // The code under test cannot read the tests.
    assert.match(run('import "../src/a";', {'src/a.js': 'require("../tests/a.test");'}).errors[0].message,
        /Cannot find module/);
});

test('every unit testing exercise that comes with the plugin can be solved', () => {
    const solutions = {
        'jest-cart': {'tests/cart.test.js': `
            import {total, discount} from '../src/cart';
            test('total', () => expect(total([{price: 5, count: 3}])).toBe(15));
            test('limit', () => expect(discount(1000)).toBe(900));
            test('below', () => expect(discount(999)).toBe(999));`},
        'jest-mock': {'tests/notify.test.js': `
            import {remind} from '../src/notify';
            import {send} from '../src/mailer';
            jest.mock('../src/mailer');
            test.each(['ok', 'refused'])('answer %s', async (answer) => {
                jest.useFakeTimers();
                send.mockClear();
                send.mockResolvedValue(answer);
                const sent = remind({email: 'ana@example.com'}, 1000);
                jest.advanceTimersByTime(999);
                expect(send).not.toHaveBeenCalled();
                jest.advanceTimersByTime(1);
                await expect(sent).resolves.toBe(answer === 'ok');
                expect(send).toHaveBeenCalledWith('ana@example.com', 'Reminder');
            });`},
        'jest-flawed': {'tests/stock.test.js': `
            import {add, remove, count, reset} from '../src/stock';
            beforeEach(() => reset());
            test('adds pieces', () => {
                expect(add('pen', 2)).toBe(2);
                expect(add('pen', 3)).toBe(5);
                expect(count('pen')).toBe(5);
            });
            test('removes a piece', () => {
                add('pen', 2);
                expect(remove('pen', 1)).toBe(1);
                expect(remove('pen', 1)).toBe(0);
            });
            test('does not remove more than there is', () => {
                add('pen', 2);
                expect(() => remove('pen', 3)).toThrow('Not enough pen');
                expect(() => remove('ink', 1)).toThrow();
                expect(count('pen')).toBe(2);
            });
            test('an unknown article is zero', () => expect(count('ink')).toBe(0));`},
        'jest-goal': {'tests/score.test.js': `
            import {letter, passes} from '../src/score';
            test.each([[95, 'A'], [90, 'A'], [89, 'B'], [75, 'B'], [74, 'C'], [50, 'C'], [49, 'F']])('letter %i', (p, l) => {
                expect(letter(p)).toBe(l);
            });
            test('passes', () => {
                expect(passes(80, 20)).toBe(true);
                expect(passes(80, 21)).toBe(false);
                expect(passes(10, 0)).toBe(false);
                expect(passes(50, 0)).toBe(true);
            });`},
        'jest-spy': {'tests/order.test.js': `
            import {place} from '../src/order';
            import {logger} from '../src/logger';
            afterEach(() => jest.restoreAllMocks());
            test('a valid order is logged', () => {
                const info = jest.spyOn(logger, 'info');
                const warn = jest.spyOn(logger, 'warn');
                expect(place({user: 'ana', items: ['pen']})).toBe(true);
                expect(info).toHaveBeenCalledWith('Order placed by ana');
                expect(warn).not.toHaveBeenCalled();
            });
            test('an empty order is refused and warned about', () => {
                const warn = jest.spyOn(logger, 'warn');
                const info = jest.spyOn(logger, 'info');
                expect(place({user: 'bo', items: []})).toBe(false);
                expect(place({user: 'bo'})).toBe(false);
                expect(warn).toHaveBeenCalledWith('Empty order for bo');
                expect(info).not.toHaveBeenCalled();
            });
            test('the limit is ten items', () => {
                const warn = jest.spyOn(logger, 'warn');
                const ten = new Array(10).fill('pen');
                expect(place({user: 'cy', items: ten})).toBe(true);
                expect(warn).not.toHaveBeenCalled();
                expect(place({user: 'cy', items: ten.concat('ink')})).toBe(false);
                expect(warn).toHaveBeenCalledWith('Too many items for cy');
            });`},
        'jest-tdd': {'tests/coupon.test.js': `
            import {applyCoupon} from '../src/coupon';
            test('SAVE10 gives 10 percent off', () => expect(applyCoupon(1000, 'SAVE10')).toBe(900));
            test('SAVE20 applies from 2000 up', () => {
                expect(applyCoupon(1999, 'SAVE20')).toBe(1999);
                expect(applyCoupon(2000, 'SAVE20')).toBe(1600);
            });
            test('errors on negative total or unknown coupon', () => {
                expect(() => applyCoupon(-1, 'SAVE10')).toThrow('Invalid total');
                expect(() => applyCoupon(500, 'NOPE')).toThrow('Unknown coupon');
            });`},
        'jest-param': {'tests/calc.test.js': `
            import {compute, getHistory, clearHistory} from '../src/calc';
            beforeEach(() => clearHistory());
            test.each([['add', 2, 3, 5], ['sub', 10, 4, 6], ['mul', 3, 4, 12], ['div', 8, 2, 4]])(
                '%s', (op, a, b, out) => expect(compute(op, a, b)).toBe(out));
            test('records history and throws on bad input', () => {
                compute('add', 1, 2);
                expect(getHistory()).toEqual([3]);
                expect(() => compute('div', 5, 0)).toThrow('Division by zero');
                expect(() => compute('pow', 2, 3)).toThrow('Unknown op');
            });`},
        'jest-doubles': {'tests/account.test.js': `
            import {BankAccount} from '../src/account';
            test('deposit and withdraw log and check limits', () => {
                const logger = {log: jest.fn()};
                const rates = {rate: () => 2};
                const acc = new BankAccount(100, logger, rates);
                expect(acc.deposit(50)).toBe(150);
                expect(logger.log).toHaveBeenCalledWith('deposit:50');
                expect(acc.withdraw(150)).toBe(0);
                expect(logger.log).toHaveBeenCalledWith('withdraw:150');
                expect(() => acc.withdraw(1)).toThrow('Insufficient funds');
            });
            test('balanceIn uses stubbed exchange rate', () => {
                const acc = new BankAccount(100, {log: () => {}}, {rate: () => 117});
                expect(acc.balanceIn('RSD')).toBe(11700);
            });`},
    };
    const jest = PRESETS.filter((preset) => preset.module === 'jest');
    assert.deepEqual(jest.map((preset) => preset.preset), Object.keys(solutions));
    for (const preset of jest) {
        const result = grade('jest_suite', preset, solutions[preset.preset]);
        assert.deepEqual([result.reason, result.fraction], ['', 1], preset.preset);
    }
});
