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
 * The testlab-v1 scenario format: validation of an exercise configuration. The PHP twin is
 * qtype_testlab\local\schema; both are tested with tests/fixtures/schema-vectors.json and report the same error codes.
 *
 * Pure functions without Moodle imports, so the same file is used by the viewer, tiny_testlab and the Node tests.
 *
 * @module     filter_testlab/schema
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

export const SCHEMA = 'testlab-v1';

/** Modules a scenario can use. */
export const MODULES = ['design', 'coverage', 'jest', 'web', 'api', 'load', 'document'];

/** Largest serialized scenario in UTF-8 bytes. */
export const MAX_BYTES = 256 * 1024;

/** Deepest allowed nesting of objects and arrays. */
export const MAX_DEPTH = 32;

const MAX_U32 = 4294967295;
const PRESET = /^[a-z0-9-]{1,64}$/;
const NAME = /^[a-z][a-z0-9_]{0,31}$/;
const PATH = /^(src|tests)\/[a-z0-9_][a-z0-9_.-]{0,59}\.js$/;
const TEST_FILE = /^tests\/.*\.(test|spec)\.js$/;

const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
const isInRange = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
// Counted in code points, as mb_strlen does.
const isText = (value, min, max) => typeof value === 'string' && isInRange(Array.from(value).length, min, max);
const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const onlyKeys = (object, keys) => Object.keys(object).every((key) => keys.includes(key));

/**
 * Whether a value nests deeper than the limit.
 *
 * @param {*} value
 * @param {number} left levels still allowed
 * @returns {boolean}
 */
const tooDeep = (value, left) => {
    if (value === null || typeof value !== 'object') {
        return false;
    }
    return left === 0 || Object.values(value).some((child) => tooDeep(child, left - 1));
};

/**
 * Check one optional field.
 *
 * @param {Object} object
 * @param {string} key
 * @param {Function} test
 * @param {string} code
 * @param {string[]} errors
 */
const optional = (object, key, test, code, errors) => {
    if (has(object, key) && !test(object[key])) {
        errors.push(code);
    }
};

/**
 * The inputs of a program: 1 to 8 integer ranges with different names.
 *
 * @param {*} inputs
 * @returns {boolean}
 */
const isInputs = (inputs) => Array.isArray(inputs) && inputs.length >= 1 && inputs.length <= 8
    && inputs.every((input) => isObject(input) && onlyKeys(input, ['name', 'type', 'min', 'max'])
        && typeof input.name === 'string' && NAME.test(input.name) && input.type === 'int'
        && isInRange(input.min, -2147483648, 2147483647) && isInRange(input.max, input.min, 2147483647))
    && new Set(inputs.map((input) => input.name)).size === inputs.length;

/**
 * The files of a unit testing exercise: at most 16, at least one under src/ and one test file (tests/*.test.js or
 * *.spec.js).
 *
 * @param {*} files
 * @returns {boolean}
 */
const isFiles = (files) => {
    if (!isObject(files)) {
        return false;
    }
    const paths = Object.keys(files);
    return paths.length <= 16
        && paths.every((path) => PATH.test(path) && isText(files[path], 0, 50000))
        && paths.some((path) => path.startsWith('src/')) && paths.some((path) => TEST_FILE.test(path));
};

/**
 * One mutant or equivalent variant: a file under src/ with either its whole new content or one replacement.
 *
 * @param {*} change
 * @param {Object} files
 * @returns {boolean}
 */
const isChange = (change, files) => isObject(change) && typeof change.file === 'string' && change.file.startsWith('src/')
    && has(files, change.file)
    && (has(change, 'content')
        ? onlyKeys(change, ['file', 'content']) && isText(change.content, 0, 50000)
        : onlyKeys(change, ['file', 'find', 'replace']) && isText(change.find, 1, 5000) && isText(change.replace, 0, 5000));

/**
 * A list of at most so many items that all pass.
 *
 * @param {*} list
 * @param {number} max
 * @param {Function} test
 * @returns {boolean}
 */
const isList = (list, max, test) => Array.isArray(list) && list.length <= max && list.every(test);

/**
 * The task of the unit testing module: all of it optional.
 *
 * @param {*} task
 * @param {*} files the files of the same scenario
 * @returns {boolean}
 */
const isJestTask = (task, files) => {
    if (!isObject(task) || !onlyKeys(task, ['mutants', 'equivalent', 'killAtLeast', 'forbid', 'hidden'])) {
        return false;
    }
    const known = isObject(files) ? files : {};
    const change = (item) => isChange(item, known);
    return (!has(task, 'mutants') || isList(task.mutants, 20, change))
        && (!has(task, 'equivalent') || isList(task.equivalent, 10, change))
        && (!has(task, 'killAtLeast')
            || (Array.isArray(task.mutants) && isInRange(task.killAtLeast, 1, task.mutants.length)))
        && (!has(task, 'forbid') || isList(task.forbid, 2, (word) => word === 'only' || word === 'skip'))
        && (!has(task, 'hidden') || isList(task.hidden, 16,
            (path) => typeof path === 'string' && path.startsWith('tests/') && has(known, path)));
};

/**
 * The task of the design module.
 *
 * @param {*} task
 * @returns {boolean}
 */
const isDesignTask = (task) => isObject(task) && onlyKeys(task, ['kind', 'mutants', 'maxTests', 'killAtLeast'])
    && task.kind === 'mutation_kill' && isInRange(task.mutants, 1, 64) && isInRange(task.maxTests, 1, 200)
    && isInRange(task.killAtLeast, 1, task.mutants);

/**
 * The constraints of the unit testing module.
 *
 * @param {*} constraints
 * @param {*} files the files of the same scenario
 * @returns {boolean}
 */
const isJestConstraints = (constraints, files) => isObject(constraints) && onlyKeys(constraints, ['editable', 'timeoutMs'])
    && (!has(constraints, 'editable') || (Array.isArray(constraints.editable)
        && constraints.editable.every((path) => typeof path === 'string' && isObject(files) && has(files, path))))
    && (!has(constraints, 'timeoutMs') || isInRange(constraints.timeoutMs, 100, 10000));

/**
 * The fields whose content depends on the module, each reported at most once.
 *
 * @param {Object} config
 * @param {string[]} errors
 */
const validateContent = (config, errors) => {
    const design = config.module === 'design';
    const jest = config.module === 'jest';
    const field = (key, required, test) => {
        if (has(config, key) ? !test(config[key]) : required) {
            errors.push(key);
        }
    };
    field('program', design, (v) => isText(v, 1, 20000));
    field('inputs', design, isInputs);
    field('files', jest, isFiles);
    const jestTask = (v) => isJestTask(v, config.files);
    field('task', false, design ? isDesignTask : jest ? jestTask : isObject);
    field('constraints', false, jest ? (v) => isJestConstraints(v, config.files) : isObject);
};

/**
 * Validate a decoded scenario.
 *
 * @param {*} config
 * @returns {{ok: boolean, errors: string[]}}
 */
export const validate = (config) => {
    if (!isObject(config)) {
        return {ok: false, errors: ['not_object']};
    }
    if (tooDeep(config, MAX_DEPTH)) {
        return {ok: false, errors: ['too_deep']};
    }
    const errors = [];
    if (config.schema !== SCHEMA) {
        errors.push('schema');
    }
    if (!MODULES.includes(config.module)) {
        errors.push('module');
    }
    if (!onlyKeys(config, ['schema', 'module', 'preset', 'meta', 'program', 'inputs', 'files', 'task', 'constraints'])) {
        errors.push('unknown_key');
    }
    optional(config, 'preset', (v) => typeof v === 'string' && PRESET.test(v), 'preset', errors);
    if (has(config, 'meta')) {
        const meta = config.meta;
        if (!isObject(meta) || !onlyKeys(meta, ['title', 'seed'])) {
            errors.push('meta');
        }
        if (isObject(meta)) {
            optional(meta, 'title', (v) => isText(v, 0, 200), 'title', errors);
            optional(meta, 'seed', (v) => isInRange(v, 0, MAX_U32), 'seed', errors);
        }
    }
    validateContent(config, errors);
    return {ok: errors.length === 0, errors};
};

/**
 * Decode and validate a serialized scenario.
 *
 * @param {string} raw JSON
 * @returns {{config: Object|null, errors: string[]}}
 */
export const parseConfig = (raw) => {
    if (typeof raw !== 'string') {
        return {config: null, errors: ['json']};
    }
    if (new TextEncoder().encode(raw).length > MAX_BYTES) {
        return {config: null, errors: ['too_large']};
    }
    let config;
    try {
        config = JSON.parse(raw);
    } catch (e) {
        return {config: null, errors: ['json']};
    }
    const result = validate(config);
    return {config: result.ok ? config : null, errors: result.errors};
};
