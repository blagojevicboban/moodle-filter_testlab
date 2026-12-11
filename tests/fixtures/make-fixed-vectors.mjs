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
 * Writes fixed-vectors.json: results of the integer arithmetic and of the generator, computed with BigInt and so
 * independently of the engine. Both engines must give them.
 *
 * Run: node tests/fixtures/make-fixed-vectors.mjs
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {writeFileSync} from 'node:fs';

const MIN = -2147483648;
const MAX = 2147483647;
const EDGES = [MIN, MIN + 1, -65536, -100, -7, -2, -1, 0, 1, 2, 7, 100, 46341, 65536, MAX - 1, MAX];
const wrap = (value) => Number(BigInt.asIntN(32, value));
const binary = {add: (a, b) => a + b, sub: (a, b) => a - b, mul: (a, b) => a * b, div: (a, b) => a / b, rem: (a, b) => a % b};

const ops = [];
Object.entries(binary).forEach(([op, exact]) => EDGES.forEach((a) => EDGES.forEach((b) => {
    if (b === 0 && (op === 'div' || op === 'rem')) {
        return;
    }
    ops.push({op, args: [a, b], expect: wrap(exact(BigInt(a), BigInt(b)))});
})));
EDGES.forEach((a) => ops.push({op: 'neg', args: [a], expect: wrap(-BigInt(a))}));

const generator = (seed) => {
    let x = BigInt(seed || 0x9E3779B9);
    return () => {
        x = BigInt.asUintN(32, x ^ (x << 13n));
        x ^= x >> 17n;
        x = BigInt.asUintN(32, x ^ (x << 5n));
        return x;
    };
};
const prng = [0, 1, 11, 2463534242, 4294967295].map((seed) => {
    const plain = generator(seed);
    return {
        seed,
        next: Array.from({length: 8}, () => Number(plain())),
        between: [[0, 9], [-5, 5], [7, 7], [MIN, MAX]].map(([min, max]) => {
            const next = generator(seed);
            const values = Array.from({length: 6}, () => Number(BigInt(min) + (next() % BigInt(max - min + 1))));
            return {min, max, values};
        }),
    };
});

const line = (list) => `[\n${list.map((item) => JSON.stringify(item)).join(',\n')}\n]`;
writeFileSync(new URL('fixed-vectors.json', import.meta.url), `{"ops": ${line(ops)},\n"prng": ${line(prng)}}\n`);
process.stdout.write(`${ops.length} operations, ${prng.length} seeds\n`);
