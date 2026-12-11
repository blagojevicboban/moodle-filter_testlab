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
 * The pseudo-random generator xorshift32, the only source of randomness. The PHP twin is qtype_testlab\local\engine\prng.
 *
 * @module     filter_testlab/engine/prng
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
/* eslint-disable no-bitwise */

/** The state used for seed 0, which xorshift32 could never leave. */
const ZERO_SEED = 0x9E3779B9;

/**
 * A generator with its own state.
 *
 * @param {number} seed whole number from 0 to 2^32 - 1
 * @returns {{next: Function, between: Function}}
 * @throws {Error} seed
 */
export const createPrng = (seed) => {
    if (!Number.isInteger(seed) || seed < 0 || seed > 0xFFFFFFFF) {
        throw new Error('seed');
    }
    let state = seed === 0 ? ZERO_SEED : seed;

    /**
     * The next number from 1 to 2^32 - 1.
     *
     * @returns {number}
     */
    const next = () => {
        let x = state | 0;
        x ^= x << 13;
        x ^= x >>> 17;
        x ^= x << 5;
        state = x >>> 0;
        return state;
    };

    /**
     * A number from min to max, both included. The remainder of next(), so very slightly uneven for large ranges.
     *
     * @param {number} min signed 32-bit integer
     * @param {number} max signed 32-bit integer, not below min
     * @returns {number}
     * @throws {Error} range
     */
    const between = (min, max) => {
        if (!Number.isInteger(min) || !Number.isInteger(max) || min < -2147483648 || max > 2147483647 || min > max) {
            throw new Error('range');
        }
        return min + (next() % (max - min + 1));
    };

    return {next, between};
};
