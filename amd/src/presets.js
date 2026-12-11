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
 * Ready exercises of TestLab. Pure data without Moodle imports.
 *
 * @module     filter_testlab/presets
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
const DISCOUNT = [
    'fn discount(total, age) {',
    '    if (age < 18) {',
    '        return total * 90 / 100;',
    '    }',
    '    if (total >= 1000) {',
    '        return total * 85 / 100;',
    '    }',
    '    return total;',
    '}',
].join('\n');

export const PRESETS = [
    {
        schema: 'testlab-v1',
        module: 'design',
        preset: 'design-discount',
        meta: {seed: 11},
        program: DISCOUNT,
        inputs: [{name: 'total', type: 'int', min: 0, max: 100000}, {name: 'age', type: 'int', min: 0, max: 120}],
        task: {kind: 'mutation_kill', mutants: 6, maxTests: 8, killAtLeast: 5},
    },
];

/**
 * The string key (of filter_testlab) of the name of a preset.
 *
 * @param {string} id
 * @returns {string}
 */
export const presetStringKey = (id) => `preset_${id.replace(/-/g, '_')}`;

/**
 * A copy of a preset.
 *
 * @param {string} id
 * @returns {Object|null}
 */
export const presetById = (id) => {
    const preset = PRESETS.find((p) => p.preset === id);
    return preset ? JSON.parse(JSON.stringify(preset)) : null;
};
