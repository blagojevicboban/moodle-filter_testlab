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
 * The template context of the results of a run. Pure functions, tested in Node.
 *
 * @module     filter_testlab/jest/results
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** Why a test suite gets no mark, as string keys. */
export const REASONS = ['timeout', 'error', 'only', 'skip', 'notests', 'failing', 'noassert', 'equivalent', 'setup',
    'coverage'];

/** The strings the results need. */
export const STRINGS = ['result_summary', 'result_passed', 'result_failed', 'result_skipped', 'result_timeout',
    'result_killed', 'result_mutant_killed', 'result_mutant_survived', 'result_noassertion',
    ...REASONS.map((reason) => `reason_${reason}`)];

/**
 * @param {{report: Object, grade: Object|null}} outcome of Sandbox.test()
 * @param {Object<string, string>} str the STRINGS, with placeholders written {name}
 * @returns {Object} context of filter_testlab/results
 */
export const resultsContext = ({report, grade}, str) => {
    const fill = (key, values) => str[key].replace(/\{(\w+)\}/g, (all, name) => (name in values ? values[name] : all));
    const status = {pass: 'result_passed', fail: 'result_failed', skip: 'result_skipped'};
    const context = {
        ok: !report.timeout && !report.errors.length && !report.failed && report.passed > 0,
        summary: report.timeout ? str.result_timeout
            : fill('result_summary', {passed: report.passed, failed: report.failed, skipped: report.skipped}),
        tests: report.tests.map((test) => ({
            name: test.name,
            status: str[status[test.status]],
            state: test.status,
            message: test.message || '',
            note: test.status === 'pass' && !test.assertions ? str.result_noassertion : '',
            hasdiff: test.expected !== undefined,
            expected: test.expected,
            received: test.received,
        })),
        haserrors: report.errors.length > 0,
        errors: report.errors,
        haslogs: report.logs.length > 0,
        logs: report.logs.join('\n'),
        hascoverage: !!(report.coverage || []).length,
        coverage: (report.coverage || []).map(({file, statements, branches, lines}) => ({
            file,
            statements: `${statements[0]}/${statements[1]}`,
            branches: `${branches[0]}/${branches[1]}`,
            lines: lines.join(', '),
        })),
        grade: null,
    };
    if (grade) {
        context.grade = {
            full: grade.fraction === 1,
            text: grade.reason ? str[`reason_${grade.reason}`]
                : fill('result_killed', {killed: grade.killed, mutants: grade.mutants, needed: grade.needed}),
            mutants: grade.reason ? [] : grade.killedlist.map((killed, i) => ({
                killed,
                text: fill(killed ? 'result_mutant_killed' : 'result_mutant_survived', {n: i + 1}),
            })),
        };
    }
    return context;
};
