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
 * Draws a cause-effect graph: causes on the left, gates in the middle, effects on the right.
 *
 * @module     filter_testlab/design/graph
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

const SVG = 'http://www.w3.org/2000/svg';
const COLUMN = 90;
const ROW = 56;
const GATES = {and: '∧', or: '∨', not: '¬'};

/**
 * Where the gates, causes and effects go.
 *
 * @param {Array<Array|null>} trees one parsed expression for every effect, null for one that is not valid
 * @param {number} causes number of causes
 * @returns {{nodes: Object[], edges: Array<Object[]>, width: number, height: number}}
 */
export const layout = (trees, causes) => {
    const height = (tree) => (tree[0] === 'c' ? 0 : 1 + Math.max(...tree.slice(1).map(height)));
    const columns = 1 + Math.max(1, ...trees.filter(Boolean).map(height));
    const rows = Math.max(causes, trees.length);
    const nodes = [];
    const edges = [];
    const taken = new Set();
    const leaves = Array.from({length: causes}, (unused, i) => {
        const node = {type: 'cause', label: `c${i + 1}`, x: 0, y: (i + 0.5) * rows / causes};
        nodes.push(node);
        return node;
    });
    const place = (tree) => {
        if (tree[0] === 'c') {
            return leaves[tree[1]];
        }
        const children = tree.slice(1).map(place);
        const x = height(tree);
        let y = children.reduce((sum, child) => sum + child.y, 0) / children.length;
        // Two gates never lie on each other.
        while (taken.has(`${x} ${Math.round(y * 2)}`)) {
            y += 0.5;
        }
        taken.add(`${x} ${Math.round(y * 2)}`);
        const node = {type: 'gate', label: GATES[tree[0]], x, y};
        nodes.push(node);
        children.forEach((child) => edges.push([child, node]));
        return node;
    };
    trees.forEach((tree, i) => {
        const effect = {type: 'effect', label: `e${i + 1}`, x: columns, y: (i + 0.5) * rows / trees.length};
        nodes.push(effect);
        if (tree) {
            edges.push([place(tree), effect]);
        }
    });
    const bottom = Math.max(rows, ...nodes.map((node) => node.y + 0.5));
    return {nodes, edges, width: (columns + 1) * COLUMN, height: bottom * ROW};
};

/**
 * Replace the content of an element with the picture.
 *
 * @param {HTMLElement} host
 * @param {Array<Array|null>} trees
 * @param {number} causes
 * @param {string} label accessible name
 */
export const drawGraph = (host, trees, causes, label) => {
    const {nodes, edges, width, height} = layout(trees, causes);
    const element = (name, attributes, text) => {
        const node = document.createElementNS(SVG, name);
        Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, value));
        if (text !== undefined) {
            node.textContent = text;
        }
        return node;
    };
    const at = (node) => ({x: (node.x + 0.5) * COLUMN, y: node.y * ROW});
    const svg = element('svg', {viewBox: `0 0 ${width} ${height}`, width, height, role: 'img', 'aria-label': label,
        'class': 'filter-testlab-graph'});
    edges.forEach(([from, to]) => {
        const a = at(from);
        const b = at(to);
        svg.append(element('line', {x1: a.x, y1: a.y, x2: b.x, y2: b.y}));
    });
    nodes.forEach((node) => {
        const {x, y} = at(node);
        svg.append(element('circle', {cx: x, cy: y, r: 18, 'class': `filter-testlab-node-${node.type}`}));
        svg.append(element('text', {x, y, dy: '0.35em', 'text-anchor': 'middle'}, node.label));
    });
    host.replaceChildren(svg);
};
