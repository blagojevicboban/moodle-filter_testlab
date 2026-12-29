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
 * The test design workspace: test cases, equivalence classes, decision tables, cause-effect graphs, pairs of values and
 * the coverage of a program.
 * Used by the filter and by qtype_testlab.
 *
 * @module     filter_testlab/design/widget
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Templates from 'core/templates';
import Notification from 'core/notification';
import {getStrings} from 'core/str';
import {parse, run} from '../engine/tl';
import {analyse} from '../engine/coverage';
import {graphs} from '../engine/cfg';
import {parseBool} from '../engine/bool';
import {grade, kindOf, checkTests, MAX_ROWS} from '../engine/design';
import {designContext, STRINGS} from './results';
import {drawGraph} from './graph';
import {drawCfg} from './cfgview';
import {localizeDesignConfig} from '../presetlabels';

/** Strings the workspace writes itself. */
const LOCAL = ['design_status_ok', 'design_status_wrong', 'design_status_invalid', 'design_status_extra',
    'design_pairs', 'design_badexpr', 'design_graph', 'design_yes', 'design_no', 'design_start', 'design_end',
    'design_line_hit', 'design_line_part', 'design_line_miss'];

/** Empty rows a new workspace starts with. */
const FIRST_ROWS = {'mutation_kill': 3, bva: 3, table: 3, pairwise: 3, coverage: 3};

/** What stands beside a line of the program that is covered, partly covered or not. */
const MARKS = {hit: '+', part: '~', miss: '-'};

let counter = 0;

/**
 * Strings with their {name} placeholders left in place.
 *
 * @returns {Promise<Object<string, string>>}
 */
const loadStrings = async() => {
    const keys = [...new Set([...STRINGS, ...LOCAL])];
    const values = await getStrings(keys.map((key) => ({key, component: 'filter_testlab'})));
    return Object.fromEntries(keys.map((key, i) => [key, values[i]]));
};

/**
 * A whole number written in a field, or the text itself when it is not one.
 *
 * @param {string} text
 * @returns {number|string|null}
 */
const number = (text) => {
    const trimmed = text.trim();
    if (trimmed === '') {
        return null;
    }
    return /^-?\d{1,10}$/.test(trimmed) ? Number(trimmed) : trimmed;
};

/**
 * The expected value written in a field: a whole number, a list such as [1, 2] or the word error.
 *
 * @param {string} text
 * @returns {*}
 */
const expectation = (text) => {
    const trimmed = text.trim();
    if (trimmed.startsWith('[')) {
        try {
            return JSON.parse(trimmed);
        } catch (e) {
            return trimmed;
        }
    }
    return number(trimmed);
};

/**
 * The part of the template context that lists what the task names, and its limits.
 *
 * @param {Object} config
 * @param {string} kind
 * @param {boolean} cases whether the answer is a list of test cases
 * @returns {Object}
 */
const taskContext = (config, kind, cases) => {
    const task = config.task || {};
    return {
        classes: kind === 'bva' ? config.inputs.filter((input) => input.name in task.partitions)
            .map(({name, min, max}) => ({name, min, max})) : [],
        conditions: (task.conditions || []).map((name, i) => ({name, key: `c${i + 1}`})),
        actions: (task.actions || []).map(({name}, i) => ({name, index: i, key: `e${i + 1}`})),
        parameters: (task.parameters || []).map(({name, values}) => ({
            name, values: values.map((value, index) => ({value, index})),
        })),
        maxtests: cases ? task.maxTests || 0 : task.maxCases || 0,
        maxrules: task.maxRules || 0,
    };
};

/**
 * The template context of the workspace.
 *
 * @param {Object} config
 * @param {Object} options as of mount()
 * @param {string} id
 * @returns {Object}
 */
const workspaceContext = (config, options, id) => {
    const task = config.task || {};
    const kind = kindOf(config);
    const cases = kind === 'mutation_kill' || kind === 'bva' || kind === 'coverage';
    const program = config.program && !task.hidden ? config.program : null;
    return {
        id,
        title: options.title || '',
        spec: options.spec || '',
        readonly: !!options.readOnly,
        cases,
        bva: kind === 'bva',
        expect: cases && kind !== 'coverage',
        coverage: kind === 'coverage',
        table: kind === 'table' && task.form !== 'graph',
        graph: kind === 'table' && task.form === 'graph',
        pairwise: kind === 'pairwise',
        hidden: !!task.hidden && cases,
        hasprogram: !!program,
        lines: program ? program.split('\n').map((text, i) => ({number: i + 1, text})) : [],
        inputs: (config.inputs || []).map(({name, min, max}) => ({name, min, max})),
        ...taskContext(config, kind, cases),
        canrun: !options.readOnly && cases && !!config.program,
        cancheck: !options.readOnly && !!options.canCheck,
    };
};

/**
 * Show the workspace in an element.
 *
 * @param {HTMLElement} element its content is replaced
 * @param {Object} config a testlab-v1 scenario of the module design
 * @param {Object} [options]
 * @param {string} [options.title]
 * @param {string} [options.spec] what the program or system must do
 * @param {Object} [options.answer] what the student had before
 * @param {boolean} [options.readOnly]
 * @param {boolean} [options.canCheck] whether the scenario holds what the mark needs
 * @param {Function} [options.onChange] called with the answer after every edit
 */
export const mount = async(element, config, options = {}) => {
    config = await localizeDesignConfig(config);
    const task = config.task || {};
    const kind = kindOf(config);
    const answer = options.answer || {};
    const str = await loadStrings();
    const {html, js} = await Templates.renderForPromise('filter_testlab/design',
        workspaceContext(config, options, `testlab-design-${++counter}`));
    await Templates.replaceNodeContents(element, html, js);

    const root = element.querySelector('.filter-testlab-design');
    const find = (selector) => root.querySelector(selector);
    const all = (selector, parent = root) => [...parent.querySelectorAll(selector)];
    const rows = find('[data-region="rows"]');
    const results = find('[data-region="results"]');
    const program = config.program ? parse(config.program).program : null;
    const analysis = kind === 'coverage' ? analyse(program) : null;
    // A quiz does not show what is covered: that would be the mark before the answer is submitted.
    const live = kind === 'coverage' && options.canCheck;

    // Colour the lines of the program and the graph by what the test cases cover; without hits clear them.
    const drawCoverage = (hits) => {
        const states = new Map();
        analysis.items.statements.concat(analysis.items.branches).forEach((item) => {
            const state = states.get(item.line) || {hit: 0, all: 0};
            state.all++;
            state.hit += hits && hits.has(item.key) ? 1 : 0;
            states.set(item.line, state);
        });
        all('[data-source-line]').forEach((line) => {
            const state = states.get(Number(line.getAttribute('data-source-line')));
            let name = '';
            if (hits && state) {
                const some = state.hit ? 'part' : 'miss';
                name = state.hit === state.all ? 'hit' : some;
            }
            line.className = name ? `filter-testlab-line-${name}` : '';
            const mark = line.querySelector('[data-mark]');
            mark.textContent = name ? MARKS[name] : '';
            mark.title = name ? str[`design_line_${name}`] : '';
            if (name) {
                mark.setAttribute('aria-label', mark.title);
            } else {
                mark.removeAttribute('aria-label');
            }
        });
        const words = {start: str.design_start, end: str.design_end, yes: str.design_yes, no: str.design_no};
        drawCfg(find('[data-region="cfg"]'), graphs(analysis.program), words, hits);
    };

    const addRow = () => {
        if (rows.children.length >= MAX_ROWS) {
            return null;
        }
        const row = find('template[data-region="row"]').content.firstElementChild.cloneNode(true);
        rows.append(row);
        return row;
    };

    const readTests = () => all('tr', rows).map((row) => ({
        row,
        'in': all('[data-input]', row).map((field) => number(field.value)),
        expect: expectation(row.querySelector('[data-expect]')?.value || ''),
    })).filter((test) => test.expect !== null || test.in.some((value) => value !== null));

    const read = () => {
        if (kind === 'coverage') {
            return {tests: readTests().map((test) => ({'in': test.in}))};
        }
        if (kind === 'mutation_kill' || kind === 'bva') {
            const result = {tests: readTests().map((test) => ({'in': test.in, expect: test.expect}))};
            if (kind === 'bva') {
                result.starts = Object.fromEntries(all('[data-starts]').map((field) => [
                    field.getAttribute('data-starts'),
                    field.value.split(/[,;\s]+/).filter(Boolean).map(number),
                ]));
            }
            return result;
        }
        if (kind === 'pairwise') {
            return {rows: all('tr', rows).map((row) => all('select', row).map((field) => field.value))
                .filter((values) => values.some((value) => value !== ''))
                .map((values) => values.map((value) => (value === '' ? null : Number(value))))};
        }
        if (task.form === 'graph') {
            return {effects: all('[data-effect]').map((field) => field.value)};
        }
        return {rules: all('tr', rows).map((row) => ({
            when: all('select', row).map((field) => field.value).join(''),
            then: all('[data-action-index]', row).filter((box) => box.checked)
                .map((box) => Number(box.getAttribute('data-action-index'))),
        })).filter((rule) => rule.then.length || /[YN]/.test(rule.when))};
    };

    // The line of every class of an input, drawn to scale.
    const drawClasses = () => {
        all('[data-starts]').forEach((field) => {
            const name = field.getAttribute('data-starts');
            const input = config.inputs.find((one) => one.name === name);
            const starts = [...new Set(field.value.split(/[,;\s]+/).map(number)
                .filter((v) => Number.isInteger(v) && v > input.min && v <= input.max))].sort((a, b) => a - b);
            const edges = [input.min, ...starts, input.max + 1];
            const line = find(`[data-line="${name}"]`);
            line.replaceChildren(...starts.concat(input.max).map((unused, i) => {
                const part = document.createElement('span');
                const last = edges[i + 1] - 1;
                part.textContent = edges[i] === last ? `${edges[i]}` : `${edges[i]} … ${last}`;
                part.style.flexGrow = String(Math.max(1, Math.round((last - edges[i] + 1) / (input.max - input.min + 1) * 100)));
                return part;
            }));
        });
    };

    const drawEffects = () => {
        const fields = all('[data-effect]');
        const trees = fields.map((field) => parseBool(field.value, task.conditions.length));
        fields.forEach((field, i) => {
            const bad = !trees[i] && field.value.trim() !== '';
            field.classList.toggle('is-invalid', bad);
            field.setAttribute('aria-invalid', String(bad));
        });
        drawGraph(find('[data-region="graph"]'), trees, task.conditions.length,
            `${str.design_graph}: ${fields.map((field, i) => `e${i + 1} = ${field.value}`).join('; ')}`);
    };

    const countPairs = () => {
        const result = grade(config, read());
        find('[data-region="pairs"]').textContent = str.design_pairs
            .replace('{covered}', result.covered).replace('{total}', result.total);
    };

    const refresh = () => {
        if (kind === 'coverage') {
            drawCoverage(null);
        } else if (kind === 'bva') {
            drawClasses();
        } else if (task.form === 'graph') {
            drawEffects();
        } else if (kind === 'pairwise') {
            countPairs();
        }
    };

    const changed = () => {
        results.textContent = '';
        refresh();
        if (options.onChange) {
            options.onChange(read());
        }
    };

    // Actual results beside the test cases.
    const runTests = () => {
        const tests = readTests();
        all('[data-actual], [data-status]', rows).forEach((cell) => {
            cell.textContent = '';
        });
        const hits = new Set();
        checkTests(config, program, tests, task.maxTests || MAX_ROWS).forEach((checked, i) => {
            const {row} = tests[i];
            if (analysis && checked.status === 'ok') {
                run(analysis.program, checked.args, hits);
            }
            row.querySelector('[data-actual]').textContent = checked.actual || '';
            const status = row.querySelector('[data-status]');
            status.textContent = str[`design_status_${checked.status}`];
            status.className = `filter-testlab-status filter-testlab-${checked.status === 'ok' ? 'pass' : 'fail'}`;
            // A test case of coverage expects nothing, so there is nothing it passes.
            if (analysis && checked.status === 'ok') {
                status.textContent = '';
            }
        });
        if (live) {
            drawCoverage(hits);
        }
    };

    const check = async() => {
        if (program) {
            runTests();
        }
        const view = await Templates.renderForPromise('filter_testlab/designresults',
            designContext(config, grade(config, read()), str));
        await Templates.replaceNodeContents(results, view.html, view.js);
    };

    // What was there before.
    const fill = () => {
        let list = [];
        if (answer.tests) {
            list = answer.tests.map((test) => (row) => {
                all('[data-input]', row).forEach((field, i) => {
                    field.value = test.in[i] ?? '';
                });
                const expect = test.expect;
                const own = row.querySelector('[data-expect]');
                if (own) {
                    own.value = Array.isArray(expect) ? JSON.stringify(expect) : expect ?? '';
                }
            });
        } else if (answer.rows) {
            list = answer.rows.map((values) => (row) => {
                all('select', row).forEach((field, i) => {
                    field.value = values[i] ?? '';
                });
            });
        } else if (answer.rules) {
            list = answer.rules.map((rule) => (row) => {
                all('select', row).forEach((field, i) => {
                    field.value = rule.when[i] || '-';
                });
                all('[data-action-index]', row).forEach((box) => {
                    box.checked = rule.then.includes(Number(box.getAttribute('data-action-index')));
                });
            });
        }
        all('[data-starts]').forEach((field) => {
            field.value = ((answer.starts || {})[field.getAttribute('data-starts')] || []).join(', ');
        });
        all('[data-effect]').forEach((field, i) => {
            field.value = (answer.effects || [])[i] || '';
        });
        if (rows) {
            rows.textContent = '';
            list.forEach((write) => {
                const row = addRow();
                if (row) {
                    write(row);
                }
            });
            const first = options.readOnly ? 0 : FIRST_ROWS[kind];
            while (rows.children.length < first) {
                addRow();
            }
        }
        if (options.readOnly) {
            all('input, select, textarea, button').forEach((field) => {
                field.disabled = true;
            });
        }
        refresh();
    };

    // Enter in a field must not send the form around the workspace, such as the one of a quiz.
    root.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && e.target.matches('input')) {
            e.preventDefault();
        }
    });
    root.addEventListener('input', changed);
    root.addEventListener('change', changed);
    root.addEventListener('click', (e) => {
        const button = e.target.closest('[data-action]');
        if (!button) {
            return;
        }
        const action = button.getAttribute('data-action');
        if (action === 'add') {
            const row = addRow();
            if (row) {
                row.querySelector('input, select').focus();
            }
        } else if (action === 'remove') {
            button.closest('tr').remove();
            changed();
        } else if (action === 'run') {
            runTests();
        } else if (action === 'check') {
            check().catch(Notification.exception);
        }
    });
    fill();
};
