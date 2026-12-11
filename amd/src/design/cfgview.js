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
 * The picture of a control flow graph: the statements one under another, jumps forward on the right and the way back of
 * a loop on the left.
 *
 * @module     filter_testlab/design/cfgview
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

const SVG = 'http://www.w3.org/2000/svg';
const ROW = 52;
const HEIGHT = 30;
const WIDTH = 220;
const INDENT = 28;
const MARGIN = 60;
const MAX_LABEL = 28;

let counter = 0;

const element = (name, attributes, text) => {
    const node = document.createElementNS(SVG, name);
    Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, value));
    if (text !== undefined) {
        node.textContent = text;
    }
    return node;
};

/**
 * The text in a node.
 *
 * @param {Object} node
 * @param {Object<string, string>} str start and end
 * @returns {string}
 */
const label = (node, str) => {
    if (node.type === 'start' || node.type === 'end') {
        return str[node.type];
    }
    const text = `${node.line}: ${node.text}`;
    return text.length > MAX_LABEL ? `${text.slice(0, MAX_LABEL - 1)}…` : text;
};

/**
 * One graph as SVG.
 *
 * @param {Object} graph of engine/cfg
 * @param {Object<string, string>} str start, end, yes and no
 * @param {Set<string>|null} hits what the test cases cover, null while none were run
 * @returns {SVGElement}
 */
const draw = (graph, str, hits) => {
    const {name, nodes, edges} = graph;
    const marker = `testlab-arrow-${++counter}`;
    const x = (i) => MARGIN + nodes[i].depth * INDENT;
    const y = (i) => i * ROW + 10;
    const right = Math.max(...nodes.map((node, i) => x(i))) + WIDTH;
    const width = right + 70;
    const height = nodes.length * ROW;
    const words = (value) => (value === null ? '' : str[value ? 'yes' : 'no']);
    const described = edges.map(({from, to, value}) => `${label(nodes[from], str)} → `
        + `${label(nodes[to], str)} ${words(value)}`.trim()).join('; ');
    const svg = element('svg', {viewBox: `0 0 ${width} ${height}`, width, height, role: 'img',
        'aria-label': `${name}: ${described}`, 'class': 'filter-testlab-cfg'});
    const defs = element('defs', {});
    const arrow = element('marker', {id: marker, viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 7, markerHeight: 7,
        orient: 'auto'});
    arrow.append(element('path', {d: 'M0 0L8 4L0 8z'}));
    defs.append(arrow);
    svg.append(defs);

    const state = (key) => (hits ? ` filter-testlab-${hits.has(key) ? 'hit' : 'miss'}` : '');
    edges.forEach(({from, to, value}) => {
        const source = nodes[from];
        const middle = y(from) + HEIGHT / 2;
        let d;
        let at;
        if (to === from + 1) {
            d = `M${x(from) + 20} ${y(from) + HEIGHT}L${x(to) + 20} ${y(to)}`;
            // Beside the line, which leans to the right into a block.
            at = {x: Math.max(x(from), x(to)) + 26, y: y(from) + HEIGHT + 13};
        } else if (to > from) {
            const lane = right + 10 + ((to - from) % 5) * 10;
            d = `M${x(from) + WIDTH} ${middle}H${lane}V${y(to) + HEIGHT / 2}H${x(to) + WIDTH}`;
            at = {x: x(from) + WIDTH + 4, y: middle - 4};
        } else {
            const lane = 10 + ((from - to) % 4) * 10;
            d = `M${x(from)} ${middle}H${lane}V${y(to) + HEIGHT / 2}H${x(to)}`;
            at = {x: x(from) - 14, y: middle - 4};
        }
        // The start has no statement: it is passed whenever anything ran.
        let covered = '';
        if (source.s !== null) {
            covered = state(source.type === 'decision' ? `b${source.s}${value ? 'T' : 'F'}` : `s${source.s}`);
        } else if (hits) {
            covered = ` filter-testlab-${hits.size ? 'hit' : 'miss'}`;
        }
        svg.append(element('path', {d, 'marker-end': `url(#${marker})`, 'class': `filter-testlab-edge${covered}`}));
        if (value !== null) {
            svg.append(element('text', at, words(value)));
        }
    });
    nodes.forEach((node, i) => {
        const round = node.type === 'start' || node.type === 'end' ? HEIGHT / 2 : 3;
        svg.append(element('rect', {x: x(i), y: y(i), width: WIDTH, height: HEIGHT, rx: round,
            'class': `filter-testlab-node-${node.type}${node.s === null ? '' : state(`s${node.s}`)}`}));
        svg.append(element('text', {x: x(i) + 10, y: y(i) + HEIGHT / 2, dy: '0.35em'}, label(node, str)));
    });
    return svg;
};

/**
 * Replace the content of an element with the graphs of the functions.
 *
 * @param {HTMLElement} host
 * @param {Object[]} graphs of engine/cfg
 * @param {Object<string, string>} str start, end, yes and no
 * @param {Set<string>|null} hits
 */
export const drawCfg = (host, graphs, str, hits) => {
    host.replaceChildren(...graphs.map((graph) => draw(graph, str, hits)));
};
