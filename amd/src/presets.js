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
 * Ready exercises of TestLab. Pure data without Moodle imports.
 *
 * @module     filter_testlab/presets
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
const DISCOUNT = [
    'fn discount(total, age) {',
    '    if (age < 18) {',
    '        return total * 90 / 100;',
    '    }',
    '    if (total >= 1000) {',
    '        return total * 85 / 100;',
    '    }',
    '    return total;',
    '}',
].join('\n');

const CART = [
    'export const total = (items) => items.reduce((sum, item) => sum + item.price * item.count, 0);',
    '',
    '// Orders of 1000 and more get 100 off.',
    'export const discount = (sum) => (sum >= 1000 ? sum - 100 : sum);',
    '',
].join('\n');

const CART_TEST = [
    "import {total, discount} from '../src/cart';",
    '',
    "describe('cart', () => {",
    "    test('adds up the items', () => {",
    '        expect(total([{price: 5, count: 3}])).toBe(15);',
    '    });',
    '',
    '    // Write more tests: which values of the sum matter for the discount?',
    '});',
    '',
].join('\n');

const NOTIFY = [
    "import {send} from './mailer';",
    '',
    '// Sends a reminder after the delay and tells whether it was delivered.',
    'export const remind = (user, delay) => new Promise((done) => {',
    '    setTimeout(async () => {',
    "        const answer = await send(user.email, 'Reminder');",
    "        done(answer === 'ok');",
    '    }, delay);',
    '});',
    '',
].join('\n');

const MAILER = [
    '// The real one talks to a mail server, which a unit test must not do.',
    'export const send = async (address, subject) => {',
    "    throw new Error('No network in tests: mock this module (' + address + ', ' + subject + ').');",
    '};',
    '',
].join('\n');

const NOTIFY_TEST = [
    "import {remind} from '../src/notify';",
    "import {send} from '../src/mailer';",
    '',
    "jest.mock('../src/mailer');",
    '',
    "test('sends the reminder after the delay', async () => {",
    '    jest.useFakeTimers();',
    "    send.mockResolvedValue('ok');",
    "    const sent = remind({email: 'ana@example.com'}, 1000);",
    '    // Advance the virtual time and check what happens before and after.',
    '    jest.advanceTimersByTime(1000);',
    '    await expect(sent).resolves.toBe(true);',
    '});',
    '',
].join('\n');

export const PRESETS = [
    {
        schema: 'testlab-v1',
        module: 'design',
        preset: 'design-discount',
        meta: {seed: 11},
        program: DISCOUNT,
        inputs: [{name: 'total', type: 'int', min: 0, max: 100000}, {name: 'age', type: 'int', min: 0, max: 120}],
        task: {kind: 'mutation_kill', mutants: 6, maxTests: 8, killAtLeast: 5},
    },
    {
        schema: 'testlab-v1',
        module: 'jest',
        preset: 'jest-cart',
        meta: {seed: 5},
        files: {'src/cart.js': CART, 'tests/cart.test.js': CART_TEST},
        task: {
            mutants: [
                {file: 'src/cart.js', find: 'sum >= 1000', replace: 'sum > 1000'},
                {file: 'src/cart.js', find: 'sum - 100 : sum', replace: 'sum - 100 : 0'},
                {file: 'src/cart.js', find: 'item.price * item.count', replace: 'item.price'},
                {file: 'src/cart.js', find: 'sum >= 1000', replace: 'sum >= 100'},
            ],
            equivalent: [
                {file: 'src/cart.js', find: 'sum >= 1000 ? sum - 100 : sum', replace: 'sum < 1000 ? sum : sum - 100'},
            ],
        },
        constraints: {editable: ['tests/cart.test.js'], timeoutMs: 2000},
    },
    {
        schema: 'testlab-v1',
        module: 'jest',
        preset: 'jest-mock',
        meta: {seed: 7},
        files: {'src/notify.js': NOTIFY, 'src/mailer.js': MAILER, 'tests/notify.test.js': NOTIFY_TEST},
        task: {
            mutants: [
                {file: 'src/notify.js', find: '}, delay);', replace: '}, 0);'},
                {file: 'src/notify.js', find: "answer === 'ok'", replace: 'true'},
                {file: 'src/notify.js', find: 'send(user.email,', replace: "send('admin@example.com',"},
            ],
        },
        constraints: {editable: ['tests/notify.test.js'], timeoutMs: 2000},
    },
];

/**
 * The string key (of filter_testlab) of the name of a preset.
 *
 * @param {string} id
 * @returns {string}
 */
export const presetStringKey = (id) => `preset_${id.replace(/-/g, '_')}`;

/**
 * A copy of a preset.
 *
 * @param {string} id
 * @returns {Object|null}
 */
export const presetById = (id) => {
    const preset = PRESETS.find((p) => p.preset === id);
    return preset ? JSON.parse(JSON.stringify(preset)) : null;
};
