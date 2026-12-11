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
 * What the browser and the CodeLab runner share when they run an exercise: preparing the files as modules, applying a
 * mutant or an equivalent variant, and judging the tests or the implementation of a student.
 *
 * A plain script: AMD module in the browser, the global testlabBuild on the runner.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function(root, factory) {
    'use strict';
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else {
        root.testlabBuild = factory();
    }
})(this, function() {
    'use strict';

    var DEFAULT_TIMEOUT = 2000;
    var SRC_PARAMS = 'module, exports, require, __esm';
    var TEST_PARAMS = SRC_PARAMS + ', describe, test, it, expect, jest, beforeEach, afterEach, beforeAll, afterAll';

    var has = function(object, key) {
        return Object.prototype.hasOwnProperty.call(object, key);
    };

    /**
     * The statements that define the files as modules of the framework, or why a file cannot be read.
     *
     * @param {Function} transform of transform.js
     * @param {object} acorn
     * @param {Object<string, string>} files path => source
     * @param {object} [cover] cover.js, to measure the coverage of the files under src/
     * @returns {{scripts: {path: string, code: string}[], errors: {file: string, message: string}[]}}
     */
    var prepare = function(transform, acorn, files, cover) {
        var scripts = [];
        var errors = [];
        Object.keys(files).sort().forEach(function(path) {
            var counted = cover && path.indexOf('src/') === 0 ? cover.instrument(acorn, files[path]) : null;
            var done = transform(acorn, counted ? counted.code : files[path]);
            if (done.error) {
                errors.push({file: path, message: done.error});
                return;
            }
            var params = path.indexOf('tests/') === 0 ? TEST_PARAMS : SRC_PARAMS;
            if (counted) {
                params += ', ' + cover.counter;
            }
            var register = counted ? '__testlab.cover(' + JSON.stringify(path) + ', ' + JSON.stringify(counted.statements)
                + ', ' + JSON.stringify(counted.branches) + ');\n' : '';
            // A block of its own lets a file declare names like the parameters.
            scripts.push({path: path, code: register + '__testlab.define(' + JSON.stringify(path) + ', function(' + params
                + ') {\n\'use strict\';\n{\n' + done.code + '\n}\n});'});
        });
        return {scripts: scripts, errors: errors};
    };

    // A report of a run that did not happen or did not end.
    var broken = function(errors) {
        return {tests: [], errors: errors, only: false, skip: false, passed: 0, failed: 0, skipped: 0, logs: []};
    };

    /**
     * The files with one change: {file, find, replace} (find must occur exactly once) or {file, content}.
     *
     * @param {Object<string, string>} files
     * @param {object} change
     * @returns {Object<string, string>|null} null when the change does not fit
     */
    var apply = function(files, change) {
        if (!change || !has(files, change.file)) {
            return null;
        }
        var source = files[change.file];
        var result = Object.assign({}, files);
        if (typeof change.content === 'string') {
            result[change.file] = change.content;
            return result;
        }
        var parts = typeof change.find === 'string' && change.find !== '' ? source.split(change.find) : [];
        if (parts.length !== 2) {
            return null;
        }
        result[change.file] = parts[0] + change.replace + parts[1];
        return result;
    };

    /**
     * The files of the exercise with those of the student over the editable ones.
     *
     * @param {object} config a testlab-v1 scenario of the module jest
     * @param {Object<string, string>} student
     * @returns {Object<string, string>}
     */
    var merge = function(config, student) {
        var constraints = config.constraints || {};
        var editable = constraints.editable || Object.keys(config.files);
        var result = Object.assign({}, config.files);
        editable.forEach(function(path) {
            if (student && has(student, path) && typeof student[path] === 'string') {
                result[path] = student[path];
            }
        });
        return result;
    };

    // Why a test suite cannot be graded on the correct code, or ''.
    var objection = function(report, forbid) {
        if (report.timeout) {
            return 'timeout';
        }
        if (report.errors.length) {
            return 'error';
        }
        if (forbid.indexOf('only') >= 0 && report.only) {
            return 'only';
        }
        if (forbid.indexOf('skip') >= 0 && report.skip) {
            return 'skip';
        }
        if (!report.passed && !report.failed) {
            return 'notests';
        }
        if (report.failed) {
            return 'failing';
        }
        var empty = report.tests.some(function(t) {
            return t.status === 'pass' && !t.assertions;
        });
        return empty ? 'noassert' : '';
    };

    // Whether the run took at least so many percent of the branches of the code.
    var coversBranches = function(report, percent) {
        var covered = 0;
        var total = 0;
        (report.coverage || []).forEach(function(file) {
            covered += file.branches[0];
            total += file.branches[1];
        });
        return covered * 100 >= percent * total;
    };

    /**
     * Grade the tests of a student: they must pass on the correct code and on its equivalent variants, and the mark is
     * the share of the mutants to kill that they killed.
     *
     * @param {object} config
     * @param {Object<string, string>} files the merged files
     * @param {Function} run async (files, timeoutMs, coverage) => report
     * @returns {Promise<object>}
     */
    var judgeSuite = async function(config, files, run) {
        var task = config.task || {};
        var timeout = (config.constraints || {}).timeoutMs || DEFAULT_TIMEOUT;
        var mutants = task.mutants || [];
        var needed = task.killAtLeast || mutants.length;
        var result = {check: 'jest_suite', fraction: 0, reason: '', killed: 0, mutants: mutants.length, needed: needed,
            killedlist: [], report: null};
        // Only the correct code is measured: the variants are there to be told apart.
        var reference = await run(files, timeout, true);
        result.report = reference;
        result.reason = objection(reference, task.forbid || ['only', 'skip']);
        if (!result.reason && task.minBranchCoverage && !coversBranches(reference, task.minBranchCoverage)) {
            result.reason = 'coverage';
        }
        if (result.reason) {
            return result;
        }
        var variants = (task.equivalent || []).concat(mutants);
        if (!mutants.length || variants.some(function(change) {
            return !apply(files, change);
        })) {
            result.reason = 'setup';
            return result;
        }
        for (var i = 0; i < (task.equivalent || []).length; i++) {
            var same = await run(apply(files, task.equivalent[i]), timeout);
            if (same.timeout || same.errors.length || same.failed) {
                result.reason = 'equivalent';
                return result;
            }
        }
        for (var j = 0; j < mutants.length; j++) {
            var report = await run(apply(files, mutants[j]), timeout);
            var killed = !!(report.timeout || report.errors.length || report.failed || !report.passed);
            result.killedlist.push(killed);
            result.killed += killed ? 1 : 0;
        }
        result.fraction = Math.min(result.killed, needed) / needed;
        return result;
    };

    /**
     * Grade the implementation of a student: the share of the tests of the teacher that pass.
     *
     * @param {object} config
     * @param {Object<string, string>} files the merged files
     * @param {Function} run async (files, timeoutMs) => report
     * @returns {Promise<object>}
     */
    var judgeImpl = async function(config, files, run) {
        var timeout = (config.constraints || {}).timeoutMs || DEFAULT_TIMEOUT;
        var report = await run(files, timeout);
        var total = report.passed + report.failed + report.skipped;
        var reason = report.timeout ? 'timeout' : report.errors.length ? 'error' : !total ? 'setup'
            : report.failed ? 'failing' : '';
        return {check: 'jest_impl', fraction: report.timeout || !total ? 0 : report.passed / total, reason: reason,
            passed: report.passed, total: total, report: report};
    };

    /**
     * Grade a response.
     *
     * @param {string} check jest_suite, jest_impl, api_test, web_test or load_find (the last three are graded as jest_suite)
     * @param {object} config
     * @param {Object<string, string>} student the files of the response
     * @param {Function} run async (files, timeoutMs) => report
     * @returns {Promise<object>}
     */
    var judge = function(check, config, student, run) {
        var judges = {'jest_suite': judgeSuite, 'jest_impl': judgeImpl, 'api_test': judgeSuite, 'web_test': judgeSuite,
            'load_find': judgeSuite};
        return judges[check](config, merge(config, student), run).then(function(result) {
            result.check = check;
            return result;
        });
    };

    return {prepare: prepare, broken: broken, apply: apply, merge: merge, judge: judge};
});
