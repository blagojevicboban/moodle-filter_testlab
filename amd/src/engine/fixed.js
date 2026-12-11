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
 * Signed 32-bit integers, the only numbers of TL. The PHP twin is qtype_testlab\local\engine\fixed.
 *
 * Arithmetic wraps around, division truncates towards zero and the remainder has the sign of the dividend.
 *
 * @module     filter_testlab/engine/fixed
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
/* eslint-disable no-bitwise */

export const MIN = -2147483648;
export const MAX = 2147483647;

/**
 * Whether a value is a signed 32-bit integer.
 *
 * @param {*} value
 * @returns {boolean}
 */
export const isInt32 = (value) => Number.isInteger(value) && value >= MIN && value <= MAX;

/**
 * An operand, checked.
 *
 * @param {number} value
 * @returns {number}
 * @throws {Error} not_int32
 */
const check = (value) => {
    if (!isInt32(value)) {
        throw new Error('not_int32');
    }
    return value | 0;
};

/**
 * A divisor, checked.
 *
 * @param {number} value
 * @returns {number}
 * @throws {Error} not_int32 or division_by_zero
 */
const divisor = (value) => {
    if (check(value) === 0) {
        throw new Error('division_by_zero');
    }
    return value;
};

export const add = (a, b) => (check(a) + check(b)) | 0;

export const sub = (a, b) => (check(a) - check(b)) | 0;

export const mul = (a, b) => Math.imul(check(a), check(b));

export const div = (a, b) => (check(a) / divisor(b)) | 0;

export const rem = (a, b) => (check(a) % divisor(b)) | 0;

export const neg = (a) => (-check(a)) | 0;
