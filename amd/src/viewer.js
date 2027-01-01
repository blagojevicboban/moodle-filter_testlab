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
 * Viewer of TestLab exercises: finds the embedded scenarios and shows them. Test design, coverage, unit testing and
 * web service exercises are interactive, the other modules are still read only.
 *
 * An embed has data-config (a scenario in JSON) or data-preset (a ready exercise).
 *
 * @module     filter_testlab/viewer
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Templates from 'core/templates';
import Notification from 'core/notification';
import {getString, getStrings} from 'core/str';
import {parseConfig} from './schema';
import {presetById, presetStringKey} from './presets';
import {sections, MODULE_RELEASE} from './describe';
import {mount} from './jest/widget';
import {mount as mountDesign} from './design/widget';
import {mount as mountDocument} from './doc/widget';
import {attach as attachClassLive} from './classlive';

const component = 'filter_testlab';

/**
 * The scenario of an embed.
 *
 * @param {HTMLElement} element
 * @returns {{config: Object|null, errors: string[]}}
 */
const readEmbed = (element) => {
    const raw = element.getAttribute('data-config');
    if (raw !== null) {
        return parseConfig(raw);
    }
    const config = presetById(element.getAttribute('data-preset'));
    return {config, errors: config ? [] : ['preset']};
};

/**
 * The template context of a valid scenario.
 *
 * @param {Object} config
 * @returns {Promise<Object>}
 */
const context = async(config) => {
    const list = sections(config);
    const presetKey = config.preset && presetById(config.preset) ? presetStringKey(config.preset) : null;
    const keys = new Set([`module_${config.module}`]);
    if (presetKey) {
        keys.add(presetKey);
    }
    list.forEach((section) => {
        if (section.heading) {
            keys.add(section.heading);
        }
        section.rows.forEach((row) => {
            if (row.label) {
                keys.add(row.label);
            }
        });
    });
    const names = [...keys];
    const values = await getStrings(names.map((key) => ({key, component})));
    const str = {};
    names.forEach((key, i) => {
        str[key] = values[i];
    });
    const moduleName = str[`module_${config.module}`];
    const title = (config.meta && config.meta.title) || (presetKey ? str[presetKey] : moduleName);
    return {
        title,
        modulename: moduleName,
        sections: list.map((section) => ({
            heading: section.heading ? str[section.heading] : section.title,
            code: section.code,
            hasrows: section.rows.length > 0,
            rows: section.rows.map((row) => ({label: row.label ? str[row.label] : row.name, value: row.text})),
        })),
        notice: await getString('notyet', component, MODULE_RELEASE[config.module]),
    };
};

/**
 * The title and the specification text of a design, coverage or document exercise.
 *
 * @param {Object} config
 * @param {String} fallback Name of the module string used when there is no title.
 * @returns {Promise<{title: String, spec: String, canCheck: Boolean}>}
 */
const taskTexts = async(config, fallback) => {
    const presetKey = config.preset && presetById(config.preset) ? presetStringKey(config.preset) : null;
    const own = (config.task || {}).spec;
    const title = (config.meta && config.meta.title) || await getString(presetKey || fallback, component);
    return {
        title,
        spec: own || (presetKey ? await getString(`${presetKey}_spec`, component) : ''),
        canCheck: true,
    };
};

/**
 * Render one TestLab widget into a container with the given state and options.
 *
 * @param {HTMLElement} host
 * @param {Object} config
 * @param {Object} extra options (title, spec, canCheck, readOnly, state, onChange)
 * @returns {Promise<boolean>}
 */
const renderWidget = async(host, config, extra) => {
    const state = extra.state || {};
    if (config.module === 'design' || config.module === 'coverage') {
        await mountDesign(host, config, {...extra, answer: state});
        return true;
    }
    if (config.module === 'document') {
        await mountDocument(host, config, {...extra, answer: state});
        return true;
    }
    if (['jest', 'api', 'web', 'load'].includes(config.module)) {
        await mount(host, config, {title: extra.title, readOnly: extra.readOnly, files: state, onChange: extra.onChange});
        return true;
    }
    return false;
};

/**
 * Mount a module that has its own screen, when the exercise belongs to one.
 *
 * @param {HTMLElement} element
 * @param {Object|null} config
 * @param {Object|null} work classlive settings from text_filter
 * @returns {Promise<boolean>} True when the exercise was mounted.
 */
const mountModule = async(element, config, work) => {
    if (!config) {
        return false;
    }
    const readOnly = element.getAttribute('data-readonly') === '1';
    let base;
    if (config.module === 'design' || config.module === 'coverage') {
        base = await taskTexts(config, `module_${config.module}`);
    } else if (config.module === 'document') {
        base = await taskTexts(config, 'module_document');
    } else if (['jest', 'api', 'web', 'load'].includes(config.module)) {
        const presetKey = config.preset && presetById(config.preset) ? presetStringKey(config.preset) : null;
        const title = (config.meta && config.meta.title)
            || await getString(presetKey || `module_${config.module}`, component);
        base = {title};
    } else {
        return false;
    }
    const workspace = document.createElement('div');
    element.textContent = '';
    element.appendChild(workspace);
    let currentState = {};
    const listeners = [];
    const onChange = (value) => {
        currentState = value || {};
        listeners.forEach((fn) => fn());
    };
    const parseState = (json) => {
        try {
            const parsed = JSON.parse(json);
            return parsed && typeof parsed === 'object' ? parsed : {};
        } catch (e) {
            return {};
        }
    };
    await renderWidget(workspace, config, {...base, readOnly, state: currentState, onChange});
    if (work && work.contextid) {
        const adapter = {
            root: workspace,
            editable: !readOnly,
            key: JSON.stringify(config),
            original: '{}',
            getState: () => JSON.stringify(currentState),
            setState: (json) => {
                currentState = parseState(json);
                renderWidget(workspace, config, {...base, readOnly, state: currentState, onChange})
                    .catch(Notification.exception);
            },
            onChange: (fn) => listeners.push(fn),
            mount: (host, json) => {
                renderWidget(host, config, {...base, readOnly: true, canCheck: false, state: parseState(json)})
                    .catch(Notification.exception);
            },
        };
        await attachClassLive({adapter, work});
    }
    return true;
};

/**
 * Mount the optional Lab Tutor character (local_labtutor) beside an interactive TestLab exercise.
 *
 * @param {HTMLElement} element
 * @param {Object} config
 * @param {?Object} tutor
 */
const addTutor = async(element, config, tutor) => {
    if (!tutor || !config || element.closest('.que')) {
        return;
    }
    const before = element.previousElementSibling;
    const prev = before && /^(P|H[1-6]|DIV)$/.test(before.tagName) && !before.querySelector('[data-testlab]')
        ? before.textContent.trim().slice(0, 1200) : '';
    const task = [(config.meta && config.meta.title) || '', prev].filter(Boolean).join('\n').slice(0, 1500);
    try {
        const {mount: mountTutor} = await import('local_labtutor/avatar');
        await mountTutor(element, {
            contextid: tutor.contextid,
            kind: 'testlab',
            name: tutor.name,
            ai: tutor.ai,
            openquiz: tutor.openquiz || '',
            speech: Boolean(tutor.speech),
            speechlang: tutor.speechlang || '',
            lang: () => config.module || 'Software Testing',
            getTask: () => task,
            getWork: () => element.textContent.replace(/\s+/g, ' ').trim().slice(0, 4000),
            getProblem: () => {
                const err = element.querySelector('.alert-danger, .text-danger, [role="alert"]');
                return err ? err.textContent.trim().slice(0, 1000) : '';
            },
            getOutcome: () => (element.querySelector('.alert-danger, .text-danger') ? 'error' : ''),
        });
    } catch (e) {
        // Optional companion plugin: without local_labtutor the exercise works as before.
    }
};

/**
 * Show one embedded exercise.
 *
 * @param {HTMLElement} element
 * @param {Object|null} work
 * @param {Object|null} tutor
 */
const show = async(element, work, tutor) => {
    element.setAttribute('data-testlab-ready', '1');
    const {config, errors} = readEmbed(element);
    if (await mountModule(element, config, work)) {
        addTutor(element, config, tutor);
        return;
    }
    const data = config ? await context(config) : {
        title: await getString('pluginname', component),
        error: await getString('error_config', component, errors.join(', ')),
    };
    const {html, js} = await Templates.renderForPromise('filter_testlab/preview', data);
    await Templates.replaceNodeContents(element, html, js);
};

/**
 * Show every embedded exercise of the page that is not shown yet.
 *
 * @param {Object|null} [work] classlive settings from text_filter
 * @param {Object|null} [tutor] Lab Tutor config (local_labtutor), null when off
 */
export const init = (work = null, tutor = null) => {
    document.querySelectorAll('[data-testlab]:not([data-testlab-ready])').forEach((element) => {
        show(element, work, tutor).catch((error) => {
            element.removeAttribute('data-testlab-ready');
            Notification.exception(error);
        });
    });
};
