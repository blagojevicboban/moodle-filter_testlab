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
 * The mini test framework, in version 0.1 only a trial: describe, test, expect().toBe and toEqual.
 *
 * No imports and no DOM: the same file, unchanged, runs in the browser and under Node.js on the CodeLab runner.
 *
 * @module     filter_testlab/engine/jest
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
/**
 * A value as text for a failure message.
 *
 * @param {*} value
 * @returns {string}
 */
const format = (value) => (typeof value === 'number' || value === undefined || typeof value === 'function'
    ? String(value) : JSON.stringify(value));

const tag = (value) => Object.prototype.toString.call(value);

/**
 * Deep equality of primitives, arrays and objects; a property holding undefined counts as absent.
 *
 * @param {*} a
 * @param {*} b
 * @returns {boolean}
 */
const equals = (a, b) => {
    if (Object.is(a, b)) {
        return true;
    }
    if (tag(a) !== tag(b)) {
        return false;
    }
    if (Array.isArray(a)) {
        return a.length === b.length && a.every((item, i) => equals(item, b[i]));
    }
    if (tag(a) !== '[object Object]') {
        return false;
    }
    const keys = (object) => Object.keys(object).filter((key) => object[key] !== undefined).sort();
    const left = keys(a);
    const right = keys(b);
    return left.length === right.length && left.every((key, i) => key === right[i] && equals(a[key], b[key]));
};

/**
 * A new, empty suite.
 *
 * @returns {{describe: Function, test: Function, it: Function, expect: Function, run: Function}}
 */
export const createSuite = () => {
    const path = [];
    const tests = [];

    const describe = (name, body) => {
        path.push(name);
        try {
            body();
        } finally {
            path.pop();
        }
    };

    const test = (name, body) => {
        tests.push({name: [...path, name].join(' > '), body});
    };

    const expect = (actual) => {
        const assert = (ok, matcher, expected) => {
            if (!ok) {
                throw new Error(`${matcher}: expected ${format(expected)}, received ${format(actual)}`);
            }
        };
        return {
            toBe: (expected) => assert(Object.is(actual, expected), 'toBe', expected),
            toEqual: (expected) => assert(equals(actual, expected), 'toEqual', expected),
        };
    };

    /**
     * Run the tests one after another, in the order of their declaration.
     *
     * @returns {Promise<{passed: number, failed: number, tests: Object[]}>}
     */
    const run = async() => {
        const results = [];
        for (const {name, body} of tests) {
            try {
                // eslint-disable-next-line no-await-in-loop
                await body();
                results.push({name, ok: true});
            } catch (error) {
                results.push({name, ok: false, message: String(error && error.message)});
            }
        }
        const passed = results.filter((result) => result.ok).length;
        return {passed, failed: results.length - passed, tests: results};
    };

    return {describe, test, it: test, expect, run};
};
