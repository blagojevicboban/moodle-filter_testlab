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
 * Grading of documents: a test case, a test plan, a bug report, the numbers of the testing pyramid and cards that match
 * terms with their meaning. The PHP twin is qtype_testlab\local\engine\docs; both are tested with
 * tests/fixtures/docs-vectors.json.
 *
 * A task is a list of fields. Each field is either right or not, and says why not with a code and its parameters, so
 * that the text of the report comes from the language files. The mark is the share of the right fields.
 *
 * @module     filter_testlab/engine/docs
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** The kinds of document task. */
export const KINDS = ['test_plan', 'bug_report', 'pyramid', 'cards'];

/** The types of field. */
export const FIELD_TYPES = ['text', 'select', 'number', 'steps'];

/** Words that say nothing as the expected result of a step. */
export const VAGUE = ['etc', 'something', 'somehow', 'works', 'ok', 'fine', 'good', 'correct', 'correctly',
    'as expected', 'it works'];

/** Fewest and most steps of a field of steps when the task does not say. */
export const STEPS_MIN = 2;
export const STEPS_MAX = 20;

/** Shortest part of a step, in characters. */
export const PART_MIN = 3;

const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);

/**
 * The text of a response value, trimmed.
 *
 * @param {*} value
 * @returns {string}
 */
const textOf = (value) => (typeof value === 'string' ? value.trim() : '');

/**
 * Whether a lower case text contains the keyword.
 *
 * @param {string} lower
 * @param {string} keyword
 * @returns {boolean}
 */
const contains = (lower, keyword) => lower.includes(keyword.toLowerCase());

/**
 * The reasons a text misses its keywords and has forbidden ones.
 *
 * @param {Object} field
 * @param {string} text
 * @returns {Object[]}
 */
const keywordReasons = (field, text) => {
    const lower = text.toLowerCase();
    const reasons = [];
    (field.any || []).forEach((group, i) => {
        if (!group.some((keyword) => contains(lower, keyword))) {
            reasons.push({code: 'missing', group: i + 1});
        }
    });
    (field.forbid || []).forEach((word) => {
        if (contains(lower, word)) {
            reasons.push({code: 'forbidden', word});
        }
    });
    return reasons;
};

/**
 * The reasons the lines of a field of steps are not well formed: each is an action and an expected result written
 * "action | result", the result says something and no action is written twice.
 *
 * @param {Object} field
 * @param {string} text
 * @returns {Object[]}
 */
const stepReasons = (field, text) => {
    const lines = text.split(/\r\n|\r|\n/).map((line) => line.trim()).filter((line) => line !== '');
    const min = field.min ?? STEPS_MIN;
    const max = field.max ?? STEPS_MAX;
    const vague = (field.vague || VAGUE).map((word) => word.toLowerCase());
    const reasons = [];
    if (lines.length < min || lines.length > max) {
        reasons.push({code: 'count', min, max});
    }
    const seen = new Set();
    lines.forEach((line, i) => {
        const bar = line.indexOf('|');
        const action = bar < 0 ? '' : line.slice(0, bar).trim();
        const expected = bar < 0 ? '' : line.slice(bar + 1).trim();
        if (Array.from(action).length < PART_MIN || Array.from(expected).length < PART_MIN) {
            reasons.push({code: 'format', line: i + 1});
            return;
        }
        if (vague.includes(expected.toLowerCase().replace(/[.!\s]+$/, ''))) {
            reasons.push({code: 'vague', line: i + 1});
        }
        const key = action.toLowerCase().replace(/\s+/g, ' ');
        if (seen.has(key)) {
            reasons.push({code: 'duplicate', line: i + 1});
        }
        seen.add(key);
    });
    return reasons;
};

/**
 * The reasons a response to one field is not right.
 *
 * @param {Object} field
 * @param {*} value
 * @returns {Object[]}
 */
const fieldReasons = (field, value) => {
    const text = textOf(value);
    if (text === '') {
        return [{code: 'empty'}];
    }
    if (field.type === 'select') {
        return /^\d{1,3}$/.test(text) && Number(text) === field.answer ? [] : [{code: 'wrong'}];
    }
    if (field.type === 'number') {
        if (!/^-?\d{1,10}$/.test(text)) {
            return [{code: 'notnumber'}];
        }
        return Math.abs(Number(text) - field.answer) <= (field.tolerance ?? 0) ? [] : [{code: 'wrong'}];
    }
    if (field.type === 'steps') {
        return [...stepReasons(field, text), ...keywordReasons(field, text)];
    }
    const reasons = [];
    if (field.min && Array.from(text).length < field.min) {
        reasons.push({code: 'short', min: field.min});
    }
    return [...reasons, ...keywordReasons(field, text)];
};

/**
 * Grade the response to a document task.
 *
 * @param {Object} config a valid scenario of the module document
 * @param {*} response field id => text
 * @returns {{kind: string, task: string, fields: Object[], passed: number, total: number, fraction: number}}
 */
export const grade = (config, response) => {
    const answers = isObject(response) ? response : {};
    const fields = config.task.fields.map((field) => {
        const reasons = fieldReasons(field, answers[field.id]);
        return {id: field.id, ok: reasons.length === 0, reasons};
    });
    const passed = fields.filter((field) => field.ok).length;
    return {kind: 'document', task: config.task.kind, fields, passed, total: fields.length, fraction: passed / fields.length};
};
