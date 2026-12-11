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
 * The control flow graph of the functions of a TL program.
 *
 * @module     filter_testlab/engine/cfg
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {unparse} from './coverage';

/**
 * A statement as source text, without its blocks.
 *
 * @param {Object} node
 * @returns {string}
 */
const textOf = (node) => {
    switch (node.t) {
        case 'if':
        case 'while':
            return `${node.t} (${unparse(node.cond)})`;
        case 'ret':
            return `return ${unparse(node.value)}`;
        case 'seti':
            return `${node.name}[${unparse(node.at)}] = ${unparse(node.value)}`;
        default:
            return `${node.t === 'let' ? 'let ' : ''}${node.name} = ${unparse(node.value)}`;
    }
};

/**
 * The graph of every function. A node is a statement; the first node is the entry and the last one the exit.
 *
 * @param {Array<Object>} program from coverage.instrument()
 * @returns {Array<{name: string, nodes: Object[], edges: Object[]}>} nodes with type (start, end, plain, decision), s,
 *     line, text and depth; edges with from, to (indexes of nodes) and value (true, false or null)
 */
export const graphs = (program) => program.map((f) => {
    const nodes = [{type: 'start', s: null, line: f.line, depth: 0}];
    const edges = [];
    const returns = [];
    const connect = (open, to) => open.forEach(({from, value}) => edges.push({from, to, value}));

    // Takes the loose ends before the statements and returns those after them.
    const block = (statements, open, depth) => {
        for (const node of statements) {
            const decision = node.t === 'if' || node.t === 'while';
            const type = decision ? 'decision' : 'plain';
            const at = nodes.push({type, s: node.s, line: node.line, text: textOf(node), depth}) - 1;
            connect(open, at);
            const yes = [{from: at, value: true}];
            const no = [{from: at, value: false}];
            if (node.t === 'ret') {
                returns.push({from: at, value: null});
                open = [];
            } else if (node.t === 'if') {
                const then = block(node.then, yes, depth + 1);
                open = then.concat(node.other ? block(node.other, no, depth + 1) : no);
            } else if (node.t === 'while') {
                connect(block(node.body, yes, depth + 1), at);
                open = no;
            } else {
                open = [{from: at, value: null}];
            }
        }
        return open;
    };

    const open = block(f.body, [{from: 0, value: null}], 0);
    const end = nodes.push({type: 'end', s: null, line: 0, depth: 0}) - 1;
    connect(open.concat(returns), end);
    return {name: f.name, nodes, edges};
});
