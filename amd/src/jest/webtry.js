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
 * The panel for driving the page of a web application exercise by hand. The steps (an action on a locator) are replayed in
 * order on a fresh page, as a test would do them; after each step the page is shown, and the steps are also written as the
 * code of a test, which the student can copy and edit (the recorder of tests).
 *
 * @module     filter_testlab/jest/webtry
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Templates from 'core/templates';
import Notification from 'core/notification';
import {getString} from 'core/str';
import {loadRuntime} from './sandbox';

/** Path of the test file that drives the page. */
const TRY_FILE = 'tests/zz_try.test.js';

/** Longest session. */
const MAX_STEPS = 40;

/** The actions that need a value (fill also accepts an empty one). */
const NEEDS_VALUE = ['select', 'press', 'goto'];

/**
 * A JavaScript string literal in single quotes.
 *
 * @param {string} text
 * @returns {string}
 */
const quote = (text) => `'${String(text).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;

/**
 * The code of a locator.
 *
 * @param {string} kind role, label, text, testid, placeholder or css
 * @param {string} text for role: "role: name" or just "role"
 * @returns {string}
 */
export const locatorCode = (kind, text) => {
    const value = String(text).trim();
    switch (kind) {
        case 'role': {
            const at = value.indexOf(':');
            const role = (at < 0 ? value : value.slice(0, at)).trim();
            const name = at < 0 ? '' : value.slice(at + 1).trim();
            return `page.getByRole(${quote(role)}${name ? `, {name: ${quote(name)}}` : ''})`;
        }
        case 'label':
            return `page.getByLabel(${quote(value)})`;
        case 'text':
            return `page.getByText(${quote(value)})`;
        case 'testid':
            return `page.getByTestId(${quote(value)})`;
        case 'placeholder':
            return `page.getByPlaceholder(${quote(value)})`;
        default:
            return `page.locator(${quote(value)})`;
    }
};

/**
 * One step as a line of a test.
 *
 * @param {Object} step action, kind, locator, value
 * @returns {string}
 */
export const stepCode = (step) => {
    if (step.action === 'goto') {
        return `await page.goto(${quote(step.value)});`;
    }
    const where = locatorCode(step.kind, step.locator);
    switch (step.action) {
        case 'fill':
            return `await ${where}.fill(${quote(step.value)});`;
        case 'select':
            return `await ${where}.selectOption(${quote(step.value)});`;
        case 'press':
            return `await ${where}.press(${quote(step.value)});`;
        default:
            return `await ${where}.${step.action}();`;
    }
};

/**
 * The code of a test that does the steps.
 *
 * @param {Object[]} steps
 * @returns {string}
 */
export const testCode = (steps) => [
    "import app from '../src/app';",
    "import {launch} from 'testlab/web';",
    '',
    "test('recorded', async() => {",
    '    const page = launch(app);',
    ...steps.map((step) => `    ${stepCode(step)}`),
    '});',
    '',
].join('\n');

/** Characters of one line of the log (longer lines are cut) and lines the panel may write (the log keeps 100). */
const PIECE = 800;
const MAX_PIECES = 90;

/** What the lines of the panel start with. */
const MARK = '#page:';

/**
 * The test file that does the steps one by one and writes the states of the page after each one as one JSON text, in lines
 * that join. When the text is too long for the log, the oldest pages are left without the preview.
 *
 * @param {Object[]} steps
 * @returns {string}
 */
export const tryScript = (steps) => [
    "import app from '../src/app';",
    "import {launch} from 'testlab/web';",
    "test('try', async() => {",
    '    const page = launch(app);',
    '    page.setDefaultTimeout(1000);',
    '    const states = [];',
    '    const log = (error) => states.push({error, url: page.url(), snapshot: page.snapshot(), html: page.html()});',
    "    log('');",
    ...steps.map((step) => [
        '    try {',
        `        ${stepCode(step)}`,
        "        log('');",
        '    } catch (e) {',
        "        log(String(e.message).split('\\n')[0]);",
        '    }',
    ].join('\n')),
    '    let text = JSON.stringify(states);',
    `    for (let i = 0; i < states.length && text.length > ${PIECE * MAX_PIECES}; i++) {`,
    "        states[i].html = '';",
    '        text = JSON.stringify(states);',
    '    }',
    `    for (let i = 0; i < text.length; i += ${PIECE}) {`,
    `        console.log('${MARK}' + text.slice(i, i + ${PIECE}));`,
    '    }',
    '});',
    '',
].join('\n');

/**
 * The states of the page that the test file of the panel wrote. What the application itself logs is left out.
 *
 * @param {string[]} logs
 * @returns {Object[]}
 */
export const readStates = (logs) => {
    try {
        return JSON.parse(logs.filter((line) => line.startsWith(MARK)).map((line) => line.slice(MARK.length)).join(''));
    } catch (e) {
        return [];
    }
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
export const mountWebTry = (root, config, sandbox, files, onInsert) => {
    const panel = root.querySelector('[data-region="webtry"]');
    if (!panel) {
        return;
    }
    const field = (name) => panel.querySelector(`[data-field="${name}"]`);
    const out = panel.querySelector('[data-region="webresult"]');
    const locbadge = panel.querySelector('[data-region="locbadge"]');
    const steps = [];
    let busy = false;

    const updateLocHint = async() => {
        if (!locbadge) {
            return;
        }
        const kind = field('kind').value;
        let level = 'medium';
        if (['role', 'label', 'testid'].includes(kind)) {
            level = 'stable';
        } else if (kind === 'css') {
            level = 'fragile';
        }
        locbadge.textContent = await getString(`web_loc_${level}`, 'filter_testlab');
        locbadge.className = `filter-testlab-locbadge filter-testlab-loc-${level} small`;
    };
    if (field('kind')) {
        field('kind').addEventListener('change', () => {
            updateLocHint().catch(Notification.exception);
        });
        updateLocHint().catch(Notification.exception);
    }

    const draw = async(lines) => {
        const entries = [{n: 0, text: await getString('web_start', 'filter_testlab'), ok: true}].concat(
            steps.map((step, i) => ({n: i + 1, text: stepCode(step), ok: true})));
        entries.forEach((entry, i) => {
            const line = lines ? lines[i] : null;
            if (line) {
                entry.ok = line.error === '';
                entry.error = line.error;
                entry.url = line.url;
                entry.snapshot = line.snapshot;
                entry.previewhtml = line.html
                    ? '<!doctype html><html><head><meta charset="utf-8"><style>'
                        + 'body{font-family:system-ui,sans-serif;font-size:13px;margin:8px;color:#1f2937}'
                        + 'h1,h2{margin:0 0 8px;font-size:16px}label{display:block;margin-top:6px;font-weight:600}'
                        + 'input,select,textarea{margin:2px 0 6px;padding:4px 6px;border:1px solid #cbd5e1;border-radius:4px}'
                        + 'button{margin:6px 4px 0 0;padding:4px 10px;border:1px solid #94a3b8;'
                        + 'border-radius:4px;background:#f8fafc}'
                        + '[role="alert"]{color:#b91c1c;background:#fef2f2;padding:4px 8px;border-radius:4px}'
                        + '[role="status"]{color:#065f46;background:#ecfdf5;padding:4px 8px;border-radius:4px}'
                        + `</style></head><body>${line.html}</body></html>`
                    : '';
            }
            entry.open = i === entries.length - 1;
        });
        const {html, js} = await Templates.renderForPromise('filter_testlab/webresult', {
            entries,
            code: steps.length ? testCode(steps) : '',
            hascode: steps.length > 0,
            caninsert: Boolean(onInsert) && steps.length > 0,
        });
        await Templates.replaceNodeContents(out, html, js);
    };

    const replay = async() => {
        if (busy) {
            return;
        }
        busy = true;
        panel.setAttribute('aria-busy', 'true');
        try {
            const {build} = await loadRuntime();
            const merged = build.merge(config, files());
            Object.keys(merged).filter((path) => path.startsWith('tests/')).forEach((path) => {
                delete merged[path];
            });
            merged[TRY_FILE] = tryScript(steps);
            const report = await sandbox.run(merged, (config.meta && config.meta.seed) || 0,
                (config.constraints || {}).timeoutMs || 2000);
            if (report.errors.length || report.timeout) {
                const message = report.timeout ? await getString('reason_timeout', 'filter_testlab')
                    : report.errors[0].message;
                await draw([{error: message, url: '', snapshot: ''}]);
            } else {
                await draw(readStates(report.logs || []));
            }
        } catch (error) {
            Notification.exception(error);
        }
        busy = false;
        panel.setAttribute('aria-busy', 'false');
    };

    const add = () => {
        const action = field('action').value;
        const step = {action, kind: field('kind').value, locator: field('locator').value, value: field('value').value};
        const missing = action === 'goto' ? step.value.trim() === ''
            : step.locator.trim() === '' || NEEDS_VALUE.includes(action) && step.value === '';
        if (missing) {
            return;
        }
        if (steps.length >= MAX_STEPS) {
            steps.shift();
        }
        steps.push(step);
        replay();
    };

    panel.addEventListener('click', (e) => {
        const button = e.target.closest('[data-action]');
        if (!button) {
            return;
        }
        const action = button.getAttribute('data-action');
        if (action === 'clear' || action === 'undo') {
            steps.splice(action === 'clear' ? 0 : steps.length - 1);
            replay();
        } else if (action === 'addstep') {
            add();
        } else if (action === 'insertweb' && onInsert && steps.length) {
            onInsert(testCode(steps));
        }
    });
    panel.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && e.target.matches('input[data-field]')) {
            e.preventDefault();
            add();
        }
    });
    // The page at the start is shown when the panel is opened for the first time.
    panel.addEventListener('toggle', () => {
        if (panel.open && !out.hasChildNodes()) {
            replay();
        }
    });
};
