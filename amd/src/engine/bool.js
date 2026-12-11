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
 * Boolean expressions over the conditions c1 to c6, the causes and effects of a cause-effect graph. The PHP twin is
 * qtype_testlab\local\engine\boolexpr.
 *
 * @module     filter_testlab/engine/bool
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** Longest expression in characters. */
export const MAX_LENGTH = 200;

const TOKEN = /[ \t\r\n]*(?:(c[1-6])|(and|&&)|(or|\|\|)|(not|!)|([()])|([^ \t\r\n]))/giy;

/**
 * Parse an expression: or, and, not, parentheses and c1 to cN.
 *
 * @param {*} text
 * @param {number} count number of conditions
 * @returns {Array|null} ['c', index from 0], ['not', a], ['and', a, b], ['or', a, b], or null when it is not valid
 */
export const parseBool = (text, count) => {
    if (typeof text !== 'string' || text.length > MAX_LENGTH) {
        return null;
    }
    const tokens = [];
    for (const match of text.matchAll(TOKEN)) {
        const [, cause, and, or, not, bracket, other] = match;
        if (other !== undefined || (cause !== undefined && Number(cause.slice(1)) > count)) {
            return null;
        }
        if (cause !== undefined) {
            tokens.push(Number(cause.slice(1)) - 1);
        } else {
            tokens.push(bracket || (and && 'and') || (or && 'or') || (not && 'not'));
        }
    }
    let position = 0;
    let valid = true;
    const accept = (token) => {
        if (tokens[position] !== token) {
            return false;
        }
        position++;
        return true;
    };
    const atom = () => {
        if (accept('not')) {
            return ['not', atom()];
        }
        if (accept('(')) {
            const inner = either();
            valid = accept(')') && valid;
            return inner;
        }
        if (typeof tokens[position] === 'number') {
            return ['c', tokens[position++]];
        }
        valid = false;
        position++;
        return null;
    };
    const both = () => {
        let node = atom();
        while (accept('and')) {
            node = ['and', node, atom()];
        }
        return node;
    };
    const either = () => {
        let node = both();
        while (accept('or')) {
            node = ['or', node, both()];
        }
        return node;
    };
    const tree = either();
    return valid && position === tokens.length ? tree : null;
};

/**
 * The value of an expression.
 *
 * @param {Array} node from parseBool()
 * @param {boolean[]} values of the conditions
 * @returns {boolean}
 */
export const evalBool = (node, values) => {
    switch (node[0]) {
        case 'c':
            return values[node[1]];
        case 'not':
            return !evalBool(node[1], values);
        case 'and':
            return evalBool(node[1], values) && evalBool(node[2], values);
        default:
            return evalBool(node[1], values) || evalBool(node[2], values);
    }
};
