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
 * What the read-only view of a scenario shows. Pure functions, tested in Node.
 *
 * A section has a heading string key or a literal title, optionally code, and rows. A row has a label string key or a
 * literal name, and a text.
 *
 * @module     filter_testlab/describe
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
/** The release in which a module becomes interactive. */
export const MODULE_RELEASE = {
    jest: '0.2', design: '0.3', coverage: '0.4', api: '0.5', web: '0.6', load: '0.7', document: '0.8',
};

/**
 * The sections of a valid scenario.
 *
 * @param {Object} config
 * @returns {Array<{heading: (string|undefined), title: (string|undefined), code: (string|undefined), rows: Object[]}>}
 */
export const sections = (config) => {
    const result = [];
    if (config.program !== undefined) {
        result.push({heading: 'section_program', code: config.program, rows: []});
    }
    if (config.inputs !== undefined) {
        const rows = config.inputs.map(({name, min, max}) => ({name, text: `${min} … ${max}`}));
        result.push({heading: 'section_inputs', rows});
    }
    if (['jest', 'api', 'web', 'load'].includes(config.module)) {
        Object.keys(config.files).sort().forEach((path) => result.push({title: path, code: config.files[path], rows: []}));
    }
    if (config.module === 'design' && config.task !== undefined) {
        const {mutants, maxTests, killAtLeast} = config.task;
        result.push({heading: 'section_task', rows: [
            {label: 'label_mutants', text: String(mutants)},
            {label: 'label_maxtests', text: String(maxTests)},
            {label: 'label_killatleast', text: String(killAtLeast)},
        ]});
    }
    return result;
};
