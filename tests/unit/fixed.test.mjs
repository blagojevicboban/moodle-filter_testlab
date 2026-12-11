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
 * Tests of the integer arithmetic and of the generator.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as fixed from '../../amd/src/engine/fixed.js';
import {createPrng} from '../../amd/src/engine/prng.js';

const vectors = JSON.parse(readFileSync(new URL('../fixtures/fixed-vectors.json', import.meta.url)));

test('every operation', () => {
    assert.ok(vectors.ops.length > 1000);
    vectors.ops.forEach(({op, args, expect}) => {
        assert.equal(fixed[op](...args), expect, `${op}(${args.join(', ')})`);
    });
});

test('overflow and division by example', () => {
    assert.equal(fixed.add(fixed.MAX, 1), fixed.MIN);
    assert.equal(fixed.mul(65536, 65536), 0);
    assert.equal(fixed.div(-7, 2), -3);
    assert.equal(fixed.rem(-7, 2), -1);
    assert.equal(fixed.div(fixed.MIN, -1), fixed.MIN);
});

test('wrong arguments are refused', () => {
    assert.throws(() => fixed.div(1, 0), /division_by_zero/);
    assert.throws(() => fixed.rem(1, 0), /division_by_zero/);
    assert.throws(() => fixed.add(1.5, 1), /not_int32/);
    assert.throws(() => fixed.add(2147483648, 0), /not_int32/);
    assert.throws(() => createPrng(-1), /seed/);
    assert.throws(() => createPrng(1).between(2, 1), /range/);
});

test('the generator', () => {
    assert.equal(createPrng(1).next(), 270369);
    vectors.prng.forEach(({seed, next, between}) => {
        const plain = createPrng(seed);
        assert.deepEqual(next.map(() => plain.next()), next, `seed ${seed}`);
        between.forEach(({min, max, values}) => {
            const generator = createPrng(seed);
            assert.deepEqual(values.map(() => generator.between(min, max)), values, `seed ${seed}, ${min} to ${max}`);
        });
    });
});
