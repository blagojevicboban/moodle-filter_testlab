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
 * The workspace of a document exercise: a form whose fields the student fills in.
 *
 * @module     filter_testlab/doc/widget
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Templates from 'core/templates';
import Notification from 'core/notification';
import {getStrings} from 'core/str';
import {grade} from '../engine/docs';
import {docContext, STRINGS} from './results';
import {localizeDocConfig} from '../presetlabels';

/** Strings the workspace writes itself. */
const LOCAL = ['doc_choose', 'doc_stepshint'];

let counter = 0;

/**
 * The strings of the workspace and of the report, with placeholders left in place.
 *
 * @returns {Promise<Object<string, string>>}
 */
const loadStrings = async() => {
    const keys = [...new Set([...STRINGS, ...LOCAL])];
    const values = await getStrings(keys.map((key) => ({key, component: 'filter_testlab'})));
    return Object.fromEntries(keys.map((key, i) => [key, values[i]]));
};

/**
 * The template context of the form.
 *
 * @param {Object} config
 * @param {Object} options as of mount()
 * @param {Object<string, string>} str
 * @param {string} id
 * @returns {Object}
 */
const formContext = (config, options, str, id) => ({
    id,
    title: options.title || '',
    spec: options.spec || '',
    cancheck: !options.readOnly && !!options.canCheck,
    choose: str.doc_choose,
    fields: config.task.fields.map((field) => ({
        key: field.id,
        id: `${id}-${field.id}`,
        label: field.label,
        hint: field.hint || (field.type === 'steps' ? str.doc_stepshint : ''),
        istext: field.type === 'text',
        issteps: field.type === 'steps',
        isnumber: field.type === 'number',
        isselect: field.type === 'select',
        options: (field.options || []).map((label, value) => ({value, label})),
    })),
});

/**
 * Show the form in an element.
 *
 * @param {HTMLElement} element its content is replaced
 * @param {Object} config a testlab-v1 scenario of the module document
 * @param {Object} [options]
 * @param {string} [options.title]
 * @param {string} [options.spec] what the document is about
 * @param {Object} [options.answer] what the student had before: field id => text
 * @param {boolean} [options.readOnly]
 * @param {boolean} [options.canCheck] whether the scenario holds what the mark needs
 * @param {Function} [options.onChange] called with the answer after every edit
 */
export const mount = async(element, config, options = {}) => {
    config = await localizeDocConfig(config);
    const str = await loadStrings();
    const {html, js} = await Templates.renderForPromise('filter_testlab/document',
        formContext(config, options, str, `testlab-document-${++counter}`));
    await Templates.replaceNodeContents(element, html, js);

    const root = element.querySelector('.filter-testlab-document');
    const fields = [...root.querySelectorAll('[data-field]')];
    const results = root.querySelector('[data-region="results"]');
    const answer = options.answer || {};

    const read = () => Object.fromEntries(fields.map((field) => [field.getAttribute('data-field'), field.value]));
    const changed = () => {
        results.textContent = '';
        if (options.onChange) {
            options.onChange(read());
        }
    };
    const check = async() => {
        const view = await Templates.renderForPromise('filter_testlab/designresults',
            docContext(config, grade(config, read()), str));
        await Templates.replaceNodeContents(results, view.html, view.js);
    };

    fields.forEach((field) => {
        const value = answer[field.getAttribute('data-field')];
        field.value = typeof value === 'string' ? value : '';
        field.disabled = !!options.readOnly;
    });
    // Enter in a field must not send the form around the workspace, such as the one of a quiz.
    root.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && e.target.matches('input')) {
            e.preventDefault();
        }
    });
    root.addEventListener('input', changed);
    root.addEventListener('change', changed);
    root.addEventListener('click', (e) => {
        if (e.target.closest('[data-action="check"]')) {
            check().catch(Notification.exception);
        }
    });
};
