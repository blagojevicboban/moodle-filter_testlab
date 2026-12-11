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
 * The template context of the mark of a test design. Pure functions, tested in Node. qtype_testlab\local\feedback builds
 * the same context.
 *
 * @module     filter_testlab/design/results
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** Most missing rows or pairs that are named. */
export const MAX_NAMED = 10;

/** The strings the report needs. */
export const STRINGS = ['design_score', 'design_killed', 'design_mutant_killed', 'design_mutant_survived',
    'design_mutant_operator', 'design_mutant_constant', 'design_mutant_negate', 'design_mutant_delete',
    'design_wrongtests', 'design_wrongcase', 'design_bva_input', 'design_bva_extra', 'design_table_right', 'design_table_missing',
    'design_table_wrong', 'design_effect_right', 'design_effect_wrong', 'design_pairs', 'design_missingpair',
    'design_morepairs', 'design_morerows'];

/**
 * The report of a grade.
 *
 * @param {Object} config
 * @param {Object} grade of engine/design
 * @param {Object<string, string>} str the STRINGS, with placeholders written {name}
 * @returns {Object} context of filter_testlab/designresults
 */
export const designContext = (config, grade, str) => {
    const fill = (key, values = {}) => str[key].replace(/\{(\w+)\}/g, (all, name) => (name in values ? values[name] : all));
    const lines = [];
    const add = (ok, key, values) => lines.push({ok, text: fill(key, values)});
    const task = config.task || {};
    // A wrong expected value makes a test case useless, so say how many there are.
    const wrong = (grade.tests || []).filter((test) => test.status !== 'ok').length;
    if (wrong) {
        add(false, 'design_wrongtests', {count: wrong});
        grade.tests.forEach((test, i) => {
            if (test.status === 'wrong') {
                add(false, 'design_wrongcase', {n: i + 1, actual: test.actual});
            }
        });
    }
    if (grade.kind === 'mutation_kill') {
        add(grade.killed >= grade.needed, 'design_killed',
            {killed: grade.killed, mutants: grade.killedlist.length, needed: grade.needed});
        grade.killedlist.forEach((killed, i) => {
            let text = fill(killed ? 'design_mutant_killed' : 'design_mutant_survived', {n: i + 1});
            // The change would give a hidden program away.
            if (!task.hidden) {
                text += ` (${fill(`design_mutant_${grade.mutants[i].kind}`, grade.mutants[i])})`;
            }
            lines.push({ok: killed, text});
        });
    } else if (grade.kind === 'bva') {
        grade.inputs.forEach((input) => {
            const full = input.found === input.classes && !input.extra && input.used === input.points;
            add(full, 'design_bva_input', input);
            if (input.extra) {
                add(false, 'design_bva_extra', input);
            }
        });
    } else if (grade.kind === 'table' && grade.effects) {
        grade.effects.forEach((right, i) => {
            add(right, right ? 'design_effect_right' : 'design_effect_wrong', {name: task.actions[i].name});
        });
    } else if (grade.kind === 'table') {
        add(grade.right === grade.total, 'design_table_right', grade);
        grade.wrong.slice(0, MAX_NAMED).forEach((one) => {
            add(false, one.missing ? 'design_table_missing' : 'design_table_wrong', {row: one.row});
        });
    } else {
        add(grade.covered === grade.total, 'design_pairs', grade);
        grade.missing.slice(0, MAX_NAMED).forEach(([a, x, b, y]) => {
            const first = task.parameters[a];
            const second = task.parameters[b];
            add(false, 'design_missingpair', {a: first.name, x: first.values[x], b: second.name, y: second.values[y]});
        });
        if (grade.missing.length > MAX_NAMED) {
            add(false, 'design_morepairs', {count: grade.missing.length - MAX_NAMED});
        }
        if (grade.extra) {
            add(false, 'design_morerows', {max: task.maxCases});
        }
    }
    return {
        full: grade.fraction === 1,
        score: fill('design_score', {score: Math.floor(grade.fraction * 100 + 1e-9)}),
        lines,
    };
};
