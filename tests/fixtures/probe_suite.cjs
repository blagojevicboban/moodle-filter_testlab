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
 * A trial suite of the mini test framework. Run under Node.js here, and on the CodeLab runner and in the browser by the
 * development checks; all three must give probe-report.json.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
module.exports = ({describe, test, it, expect}) => {
    describe('cart', () => {
        test('adds', () => expect(1 + 2).toBe(3));
        it('compares deeply', () => expect({items: [{id: 1}], note: undefined}).toEqual({items: [{id: 1}]}));
        describe('failing', () => {
            test('number', () => expect(0.1 + 0.2).toBe(0.3));
            test('object', () => expect({a: [1, 2]}).toEqual({a: [1, 3]}));
        });
    });
    test('waits for a promise', async() => {
        const value = await Promise.resolve('č');
        expect(value).toBe('č');
    });
    test('throws', () => {
        throw new Error('boom');
    });
};
