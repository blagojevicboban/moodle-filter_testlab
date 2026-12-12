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
 * The report of a graded document, as the context of filter_testlab/designresults.
 *
 * @module     filter_testlab/doc/results
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** The strings the report needs. */
export const STRINGS = ['design_score', 'doc_field_ok', 'doc_r_empty', 'doc_r_short', 'doc_r_missing', 'doc_r_forbidden',
    'doc_r_wrong', 'doc_r_notnumber', 'doc_r_count', 'doc_r_format', 'doc_r_vague', 'doc_r_duplicate'];

/**
 * The report of a grade.
 *
 * @param {Object} config
 * @param {Object} grade of engine/docs
 * @param {Object<string, string>} str the STRINGS, with placeholders written {name}
 * @returns {Object} context of filter_testlab/designresults
 */
export const docContext = (config, grade, str) => {
    const fill = (key, values) => str[key].replace(/\{(\w+)\}/g, (all, name) => (name in values ? values[name] : all));
    const labels = Object.fromEntries(config.task.fields.map((field) => [field.id, field.label]));
    const lines = [];
    grade.fields.forEach((field) => {
        if (field.ok) {
            lines.push({ok: true, info: false, text: fill('doc_field_ok', {label: labels[field.id]})});
            return;
        }
        field.reasons.forEach((reason) => {
            const {code, ...values} = reason;
            lines.push({ok: false, info: false, text: fill(`doc_r_${code}`, {label: labels[field.id], ...values})});
        });
    });
    return {
        full: grade.fraction === 1,
        score: fill('design_score', {score: Math.floor(grade.fraction * 100 + 1e-9)}),
        lines,
    };
};
