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
 * Localize labels and options of built-in TestLab document and test-design presets without changing grading data.
 *
 * @module     filter_testlab/presetlabels
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {getStrings} from 'core/str';

const COMPONENT = 'filter_testlab';

/** Built-in document presets whose field labels and select options have language strings. */
const DOC_OPTIONS = {
    'doc-bugreport': {
        type: ['pf_doc_bugreport_type_0', 'pf_doc_bugreport_type_1', 'pf_doc_bugreport_type_2', 'pf_doc_bugreport_type_3'],
        severity: ['pf_doc_bugreport_severity_0', 'pf_doc_bugreport_severity_1',
            'pf_doc_bugreport_severity_2', 'pf_doc_bugreport_severity_3'],
    },
    'doc-pyramid': {
        level: ['pf_doc_pyramid_level_0', 'pf_doc_pyramid_level_1', 'pf_doc_pyramid_level_2'],
    },
    'doc-strategy': {
        risk: ['pf_doc_strategy_risk_0', 'pf_doc_strategy_risk_1', 'pf_doc_strategy_risk_2'],
        owner: ['pf_doc_strategy_owner_0', 'pf_doc_strategy_owner_1', 'pf_doc_strategy_owner_2'],
    },
    'doc-terms': {
        c1: ['pf_doc_terms_opt_0', 'pf_doc_terms_opt_1', 'pf_doc_terms_opt_2'],
        c2: ['pf_doc_terms_opt_0', 'pf_doc_terms_opt_1', 'pf_doc_terms_opt_2'],
        c3: ['pf_doc_terms_opt_0', 'pf_doc_terms_opt_1', 'pf_doc_terms_opt_2'],
        c4: ['pf_doc_terms_opt_0', 'pf_doc_terms_opt_1', 'pf_doc_terms_opt_2'],
        c5: ['pf_doc_terms_opt_0', 'pf_doc_terms_opt_1', 'pf_doc_terms_opt_2'],
    },
};

const DOC_FIELDS = {
    'doc-testcase': ['title', 'precondition', 'steps', 'data'],
    'doc-bugreport': ['title', 'steps', 'expected', 'actual', 'type', 'severity'],
    'doc-pyramid': ['unit', 'integration', 'ui', 'total', 'level', 'share'],
    'doc-strategy': ['scope', 'levels', 'criteria', 'risk', 'owner'],
    'doc-terms': ['c1', 'c2', 'c3', 'c4', 'c5'],
};

const DESIGN_PRESETS = {
    'design-table': {conditions: 3, actions: 3},
    'design-graph': {conditions: 3, actions: 3},
    'design-pairwise': {parameters: [3, 3, 2, 2]},
};

/**
 * Load a map of string keys from filter_testlab.
 *
 * @param {string[]} keys
 * @returns {Promise<Object<string, string>>}
 */
const fetchMap = async(keys) => {
    const unique = [...new Set(keys)];
    if (!unique.length) {
        return {};
    }
    const values = await getStrings(unique.map((key) => ({key, component: COMPONENT})));
    return Object.fromEntries(unique.map((key, i) => [key, values[i]]));
};

/**
 * Return a copy of a document scenario with localized labels and options when it is a built-in preset.
 *
 * @param {Object} config
 * @returns {Promise<Object>}
 */
export const localizeDocConfig = async(config) => {
    const id = config && config.preset;
    const known = id && DOC_FIELDS[id];
    if (!known || !config.task || !Array.isArray(config.task.fields)) {
        return config;
    }
    const prefix = `pf_${id.replace(/-/g, '_')}_`;
    const optMap = DOC_OPTIONS[id] || {};
    const keys = [];
    config.task.fields.forEach((field) => {
        if (known.includes(field.id)) {
            keys.push(`${prefix}${field.id}`);
        }
        if (optMap[field.id] && Array.isArray(field.options) && field.options.length === optMap[field.id].length) {
            keys.push(...optMap[field.id]);
        }
    });
    const str = await fetchMap(keys);
    const fields = config.task.fields.map((field) => {
        const label = known.includes(field.id) ? (str[`${prefix}${field.id}`] || field.label) : field.label;
        const optKeys = optMap[field.id];
        const options = optKeys && Array.isArray(field.options) && field.options.length === optKeys.length
            ? optKeys.map((k, i) => str[k] || field.options[i])
            : field.options;
        return {...field, label, ...(options ? {options} : {})};
    });
    return {...config, task: {...config.task, fields}};
};

/**
 * Collect string keys needed to localize a built-in design preset.
 *
 * @param {Object} task
 * @param {Object} spec
 * @param {string} prefix
 * @returns {string[]}
 */
const collectDesignKeys = (task, spec, prefix) => {
    const keys = [];
    if (spec.conditions && Array.isArray(task.conditions) && task.conditions.length === spec.conditions) {
        for (let i = 0; i < spec.conditions; i++) {
            keys.push(`${prefix}c${i}`);
        }
    }
    if (spec.actions && Array.isArray(task.actions) && task.actions.length === spec.actions) {
        for (let i = 0; i < spec.actions; i++) {
            keys.push(`${prefix}a${i}`);
        }
    }
    if (spec.parameters && Array.isArray(task.parameters) && task.parameters.length === spec.parameters.length) {
        spec.parameters.forEach((count, pi) => {
            keys.push(`${prefix}p${pi}`);
            const param = task.parameters[pi];
            if (param && Array.isArray(param.values) && param.values.length === count) {
                for (let vi = 0; vi < count; vi++) {
                    keys.push(`${prefix}p${pi}_v${vi}`);
                }
            }
        });
    }
    return keys;
};

/**
 * Apply fetched localized strings to a design task copy.
 *
 * @param {Object} task
 * @param {Object} spec
 * @param {string} prefix
 * @param {Object<string, string>} str
 * @returns {Object}
 */
const applyDesignLabels = (task, spec, prefix, str) => {
    const out = {...task};
    if (spec.conditions && Array.isArray(out.conditions) && out.conditions.length === spec.conditions) {
        out.conditions = out.conditions.map((name, i) => str[`${prefix}c${i}`] || name);
    }
    if (spec.actions && Array.isArray(out.actions) && out.actions.length === spec.actions) {
        out.actions = out.actions.map((action, i) => ({...action, name: str[`${prefix}a${i}`] || action.name}));
    }
    if (spec.parameters && Array.isArray(out.parameters) && out.parameters.length === spec.parameters.length) {
        out.parameters = out.parameters.map((param, pi) => ({
            ...param,
            name: str[`${prefix}p${pi}`] || param.name,
            values: param.values.length === spec.parameters[pi]
                ? param.values.map((val, vi) => str[`${prefix}p${pi}_v${vi}`] || val)
                : param.values,
        }));
    }
    return out;
};

/**
 * Return a copy of a design scenario with localized conditions, actions and parameters when it is a built-in preset.
 *
 * @param {Object} config
 * @returns {Promise<Object>}
 */
export const localizeDesignConfig = async(config) => {
    const id = config && config.preset;
    const spec = id && DESIGN_PRESETS[id];
    if (!spec || !config.task) {
        return config;
    }
    const prefix = `pf_${id.replace(/-/g, '_')}_`;
    const str = await fetchMap(collectDesignKeys(config.task, spec, prefix));
    return {...config, task: applyDesignLabels(config.task, spec, prefix, str)};
};
