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
 * The panel for running a load test by hand on the server of a load exercise: the plan of the virtual users is typed in a
 * form, the simulator runs it on the model of the server, and the result is shown as numbers, a table by endpoint and by
 * second, and two charts. The plan is also written as code, so that it can be copied into a test.
 *
 * @module     filter_testlab/jest/loadtry
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Templates from 'core/templates';
import Notification from 'core/notification';
import {getString} from 'core/str';
import {loadRuntime} from './sandbox';

/** Path of the test file that runs the plan. */
const TRY_FILE = 'tests/zz_try.test.js';

/** The longest line of the log (the framework cuts longer lines); the result is sent in pieces of this size. */
const PIECE = 800;

/** Size of a chart in the units of its view box. */
const CHART = {width: 300, height: 90};

/**
 * A JavaScript string literal in single quotes.
 *
 * @param {string} text
 * @returns {string}
 */
const quote = (text) => `'${String(text).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

/**
 * The plan from the values of the form.
 *
 * @param {Object<string, string>} values the text of each field
 * @returns {Object} the plan
 */
export const planOf = (values) => {
    const number = (text, fallback) => {
        const value = parseInt(String(text).trim(), 10);
        return Number.isFinite(value) ? value : fallback;
    };
    return {
        users: number(values.users, 10),
        rampUp: number(values.rampup, 0),
        duration: number(values.duration, 30),
        think: number(values.think, 1000),
        steps: String(values.steps).split('\n').map((line) => line.trim()).filter((line) => line !== ''),
    };
};

/**
 * The plan as the code that a test would use.
 *
 * @param {Object} plan
 * @returns {string}
 */
export const planCode = (plan) => [
    "import system from '../src/system';",
    "import {simulate} from 'testlab/load';",
    '',
    'const result = simulate(system, {',
    `    users: ${plan.users},`,
    `    rampUp: ${plan.rampUp},`,
    `    duration: ${plan.duration},`,
    `    think: ${plan.think},`,
    `    steps: [${plan.steps.map(quote).join(', ')}],`,
    '});',
    '',
].join('\n');

/**
 * The plan as a whole test: its constant stays inside, so the test can be inserted more than once.
 *
 * @param {Object} plan
 * @returns {string}
 */
export const planTest = (plan) => {
    const [system, simulate, , ...code] = planCode(plan).trimEnd().split('\n');
    return [system, simulate, '', "test('recorded load', () => {", ...code.map((line) => `    ${line}`),
        '    expect(result.requests).toBeGreaterThan(0);', '});', ''].join('\n');
};

/**
 * The test file that runs the plan and writes the result as lines of JSON to the log, in pieces that join into one text.
 * The timeline goes as lists of numbers to keep the text short.
 *
 * @param {Object} plan
 * @returns {string}
 */
export const tryScript = (plan) => [
    "import system from '../src/system';",
    "import {simulate} from 'testlab/load';",
    "test('try', () => {",
    '    let text;',
    '    try {',
    `        const result = simulate(system, ${JSON.stringify(plan)});`,
    '        result.timeline = result.timeline.map((r) => [r.t, r.users, r.throughput, r.errors, r.p95, r.busy, r.queued]);',
    '        text = JSON.stringify({result});',
    '    } catch (e) {',
    '        text = JSON.stringify({error: String(e.message)});',
    '    }',
    `    for (let i = 0; i < text.length; i += ${PIECE}) {`,
    `        console.log(text.slice(i, i + ${PIECE}));`,
    '    }',
    '});',
    '',
].join('\n');

/**
 * The points of a line chart of the values by second.
 *
 * @param {number[]} values
 * @returns {{points: string, max: number}}
 */
export const chartPoints = (values) => {
    const max = Math.max(1, ...values);
    const step = values.length > 1 ? CHART.width / (values.length - 1) : 0;
    const points = values.map((value, i) => `${Math.round(i * step * 10) / 10},${Math.round((CHART.height
        - value / max * CHART.height) * 10) / 10}`).join(' ');
    return {points, max};
};

/**
 * The rows of the timeline as objects, from the lists of numbers the test file writes.
 *
 * @param {number[][]} rows t, users, throughput, errors, p95, busy, queued
 * @returns {Object[]}
 */
export const timelineOf = (rows) => rows.map(([t, users, throughput, errors, p95, busy, queued]) => (
    {t, users, throughput, errors, p95, busy, queued}));

/**
 * What the template of the result needs.
 *
 * @param {Object} result the result of simulate()
 * @param {Object} plan
 * @param {Object<string, string>} labels the names of the charts
 * @returns {Object}
 */
export const resultContext = (result, plan, labels) => {
    const percent = (value) => `${Math.round(value * 1000) / 10} %`;
    const latency = chartPoints(result.timeline.map((row) => row.p95));
    const rate = chartPoints(result.timeline.map((row) => row.throughput));
    return {
        figures: [
            {name: 'requests', value: result.requests},
            {name: 'errors', value: `${result.errors} (${percent(result.errorRate)})`},
            {name: 'throughput', value: `${result.throughput} /s`},
            {name: 'mean', value: `${result.mean} ms`},
            {name: 'p50', value: `${result.p50} ms`},
            {name: 'p90', value: `${result.p90} ms`},
            {name: 'p95', value: `${result.p95} ms`},
            {name: 'p99', value: `${result.p99} ms`},
            {name: 'max', value: `${result.max} ms`},
            {name: 'workers', value: percent(result.utilization.workers)},
            {name: 'queue', value: result.maxQueue},
        ].map((figure) => Object.assign(figure, {label: labels[figure.name]})),
        endpoints: Object.keys(result.endpoints).sort().map((url) => Object.assign({url}, result.endpoints[url])),
        timeline: result.timeline,
        latency: {label: labels.chartlatency, points: latency.points, max: `${latency.max} ms`},
        rate: {label: labels.chartrate, points: rate.points, max: `${rate.max} /s`},
        seconds: result.timeline.length,
        code: planCode(plan),
    };
};

/**
 * Make the panel of the root work.
 *
 * @param {HTMLElement} root the workspace
 * @param {Object} config the scenario
 * @param {Object} sandbox
 * @param {Function} files returns the files of the student
 * @param {Function} [onInsert] inserts generated test code into the editor
 */
export const mountLoadTry = (root, config, sandbox, files, onInsert) => {
    const panel = root.querySelector('[data-region="loadtry"]');
    if (!panel) {
        return;
    }
    const out = panel.querySelector('[data-region="loadresult"]');
    const values = () => {
        const result = {};
        panel.querySelectorAll('[data-field]').forEach((input) => {
            result[input.getAttribute('data-field')] = input.value;
        });
        return result;
    };
    let busy = false;
    let lastPlan = null;

    const message = async(text) => {
        const {html, js} = await Templates.renderForPromise('filter_testlab/loadresult', {error: text});
        await Templates.replaceNodeContents(out, html, js);
    };

    const run = async() => {
        if (busy) {
            return;
        }
        const plan = planOf(values());
        busy = true;
        panel.setAttribute('aria-busy', 'true');
        try {
            const {build} = await loadRuntime();
            const merged = build.merge(config, files());
            Object.keys(merged).filter((path) => path.startsWith('tests/')).forEach((path) => {
                delete merged[path];
            });
            merged[TRY_FILE] = tryScript(plan);
            const report = await sandbox.run(merged, (config.meta && config.meta.seed) || 0,
                Math.max(5000, (config.constraints || {}).timeoutMs || 2000));
            if (report.errors.length || report.timeout) {
                await message(report.timeout ? await getString('reason_timeout', 'filter_testlab')
                    : report.errors[0].message);
            } else {
                let answer;
                try {
                    answer = JSON.parse((report.logs || []).join(''));
                } catch (e) {
                    answer = {error: '?'};
                }
                if (answer.error !== undefined) {
                    await message(answer.error);
                } else {
                    const names = ['requests', 'errors', 'throughput', 'mean', 'p50', 'p90', 'p95', 'p99', 'max', 'workers',
                        'queue', 'chartlatency', 'chartrate'];
                    const strings = await Promise.all(names.map((name) => getString(`load_${name}`, 'filter_testlab')));
                    const labels = {};
                    names.forEach((name, i) => {
                        labels[name] = strings[i];
                    });
                    answer.result.timeline = timelineOf(answer.result.timeline);
                    lastPlan = plan;
                    const {html, js} = await Templates.renderForPromise('filter_testlab/loadresult',
                        Object.assign(resultContext(answer.result, plan, labels), {caninsert: Boolean(onInsert)}));
                    await Templates.replaceNodeContents(out, html, js);
                }
            }
        } catch (error) {
            Notification.exception(error);
        }
        busy = false;
        panel.setAttribute('aria-busy', 'false');
    };

    panel.addEventListener('click', (e) => {
        if (e.target.closest('[data-action="loadrun"]')) {
            run();
        } else if (e.target.closest('[data-action="insertload"]') && onInsert && lastPlan) {
            onInsert(planTest(lastPlan));
        }
    });
    panel.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && e.target.matches('input[data-field]')) {
            e.preventDefault();
            run();
        }
    });
};
