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
 * The unit testing workspace: the files of an exercise in tabs, run in the browser, and the report. Used by the filter
 * and by qtype_testlab, for the modules jest and api (the tests of a web service).
 *
 * @module     filter_testlab/jest/widget
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Templates from 'core/templates';
import Notification from 'core/notification';
import {getStrings} from 'core/str';
import {createEditor} from '../ui/editor';
import {Sandbox} from './sandbox';
import {mountTry} from './tryit';
import {mountWebTry} from './webtry';
import {mountLoadTry} from './loadtry';
import {downloadHtmlReport} from './exportreport';
import {insertSnippet} from './insert';
import {resultsContext, STRINGS} from './results';

/** Pause after the last edit before watch mode runs again. */
const WATCH_MS = 800;

let counter = 0;

/**
 * The strings of the results, with {name} placeholders left in place.
 *
 * @returns {Promise<Object<string, string>>}
 */
const loadStrings = async() => {
    const values = await getStrings(STRINGS.map((key) => ({key, component: 'filter_testlab'})));
    return Object.fromEntries(STRINGS.map((key, i) => [key, values[i]]));
};

/**
 * Tabs with the keyboard behaviour of the WAI-ARIA tab pattern.
 *
 * @param {HTMLElement} root
 */
const initTabs = (root) => {
    const tabs = [...root.querySelectorAll('[role="tab"]')];
    const select = (tab) => {
        tabs.forEach((other) => {
            const active = other === tab;
            other.setAttribute('aria-selected', String(active));
            other.tabIndex = active ? 0 : -1;
            other.classList.toggle('active', active);
            root.querySelector(`#${other.getAttribute('aria-controls')}`).hidden = !active;
        });
    };
    tabs.forEach((tab, i) => {
        tab.addEventListener('click', () => select(tab));
        tab.addEventListener('keydown', (e) => {
            const step = {ArrowRight: 1, ArrowLeft: -1}[e.key];
            const next = step ? tabs[(i + step + tabs.length) % tabs.length]
                : {Home: tabs[0], End: tabs[tabs.length - 1]}[e.key];
            if (next) {
                e.preventDefault();
                select(next);
                next.focus();
            }
        });
    });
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
    const hidden = task.hidden || [];
    const editable = (config.constraints || {}).editable || Object.keys(config.files);
    const given = options.files || {};
    // What the student writes comes first.
    const paths = Object.keys(config.files).filter((path) => !hidden.includes(path)).sort((a, b) =>
        Number(editable.includes(b)) - Number(editable.includes(a)) || a.localeCompare(b));
    return {
        id,
        title: options.title || '',
        cancheck: !options.readOnly && options.canCheck !== false && !!(task.mutants || []).length,
        readonly: !!options.readOnly,
        isapi: config.module === 'api',
        isweb: config.module === 'web',
        isload: config.module === 'load',
        files: paths.map((path, i) => {
            const canedit = editable.includes(path);
            return {
                path,
                index: i,
                first: i === 0,
                locked: !canedit || !!options.readOnly,
                fixed: !canedit,
                content: canedit && typeof given[path] === 'string' ? given[path] : config.files[path],
            };
        }),
    };
};

/**
 * Show the workspace in an element.
 *
 * @param {HTMLElement} element its content is replaced
 * @param {Object} config a testlab-v1 scenario of the module jest or api; hidden tests are not shown
 * @param {Object} [options]
 * @param {string} [options.title]
 * @param {Object<string, string>} [options.files] what the student had before
 * @param {boolean} [options.readOnly]
 * @param {boolean} [options.canCheck] false hides the check against the mutants
 * @param {Function} [options.onChange] called with the editable files after every edit
 */
export const mount = async(element, config, options = {}) => {
    const editable = (config.constraints || {}).editable || Object.keys(config.files);
    const {html, js} = await Templates.renderForPromise('filter_testlab/jest',
        workspaceContext(config, options, `testlab-jest-${++counter}`));
    await Templates.replaceNodeContents(element, html, js);

    const root = element.querySelector('.filter-testlab-jest');
    initTabs(root);
    const results = root.querySelector('[data-region="results"]');
    const toolbar = root.querySelector('.filter-testlab-toolbar');
    const buttons = toolbar ? [...toolbar.querySelectorAll('[data-action]')] : [];
    const exportBtn = toolbar ? toolbar.querySelector('[data-action="exportreport"]') : null;
    const watch = root.querySelector('[data-region="watch"]');
    const sandbox = new Sandbox(root);
    const editors = new Map();
    let lastOutcome = null;
    let timer = null;
    let running = false;
    let again = null;

    const files = () => Object.fromEntries([...editors].map(([path, editor]) => [path, editor.getValue()]));

    const setBusy = (busy) => {
        running = busy;
        root.setAttribute('aria-busy', String(busy));
        buttons.forEach((button) => {
            button.disabled = busy || (button === exportBtn && !lastOutcome);
        });
    };

    const run = async(check) => {
        if (running) {
            again = check;
            return;
        }
        setBusy(true);
        try {
            const outcome = await sandbox.test(config, files(), check);
            lastOutcome = outcome;
            const view = await Templates.renderForPromise('filter_testlab/results',
                resultsContext(outcome, await loadStrings()));
            await Templates.replaceNodeContents(results, view.html, view.js);
        } catch (error) {
            Notification.exception(error);
        }
        setBusy(false);
        if (again !== null) {
            const next = again;
            again = null;
            run(next);
        }
    };

    const changed = () => {
        if (options.onChange) {
            options.onChange(files());
        }
        clearTimeout(timer);
        if (watch && watch.checked) {
            timer = setTimeout(() => run(false), WATCH_MS);
        }
    };

    const insertIntoEditor = (snippet) => {
        const entry = [...editors.entries()][0];
        if (!entry) {
            return;
        }
        const [, editor] = entry;
        editor.setValue(insertSnippet(editor.getValue(), snippet));
        changed();
    };

    mountTry(root, config, sandbox, () => files(), insertIntoEditor);
    mountWebTry(root, config, sandbox, () => files(), insertIntoEditor);
    mountLoadTry(root, config, sandbox, () => files(), insertIntoEditor);

    root.querySelectorAll('textarea[data-path]').forEach((area) => {
        const path = area.getAttribute('data-path');
        const editor = createEditor(area, {label: path, onChange: changed});
        if (editable.includes(path)) {
            editors.set(path, editor);
        }
    });

    if (toolbar) {
        toolbar.addEventListener('click', (e) => {
            const button = e.target.closest('[data-action]');
            if (!button) {
                return;
            }
            const action = button.getAttribute('data-action');
            if (action === 'reset') {
                editors.forEach((editor, path) => editor.setValue(config.files[path]));
                results.textContent = '';
                lastOutcome = null;
                if (exportBtn) {
                    exportBtn.disabled = true;
                }
                changed();
            } else if (action === 'exportreport') {
                if (lastOutcome) {
                    downloadHtmlReport(options.title || config.preset || 'TestLab', lastOutcome);
                }
            } else {
                run(action === 'check');
            }
        });
    }
};
