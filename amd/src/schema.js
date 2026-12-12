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

import {parse} from './engine/tl';
import {parseBool} from './engine/bool';
import {analyse, CRITERIA} from './engine/coverage';
import {KINDS as DOC_KINDS, FIELD_TYPES} from './engine/docs';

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
    const keys = ['mutants', 'equivalent', 'killAtLeast', 'minBranchCoverage', 'forbid', 'hidden'];
    if (!isObject(task) || !onlyKeys(task, keys)) {
        return false;
    }
    const known = isObject(files) ? files : {};
    const change = (item) => isChange(item, known);
    return (!has(task, 'mutants') || isList(task.mutants, 20, change))
        && (!has(task, 'equivalent') || isList(task.equivalent, 10, change))
        && (!has(task, 'killAtLeast')
            || (Array.isArray(task.mutants) && isInRange(task.killAtLeast, 1, task.mutants.length)))
        && (!has(task, 'minBranchCoverage') || isInRange(task.minBranchCoverage, 1, 100))
        && (!has(task, 'forbid') || isList(task.forbid, 2, (word) => word === 'only' || word === 'skip'))
        && (!has(task, 'hidden') || isList(task.hidden, 16,
            (path) => typeof path === 'string' && path.startsWith('tests/') && has(known, path)));
};

/**
 * A list of so many items that all pass.
 *
 * @param {*} list
 * @param {number} min
 * @param {number} max
 * @param {Function} test
 * @returns {boolean}
 */
const isListOf = (list, min, max, test) => isList(list, max, test) && list.length >= min;

/**
 * The classes of a boundary value task: for some inputs, the first numbers of the classes after the first one.
 *
 * @param {*} partitions
 * @param {*} inputs the inputs of the same scenario
 * @returns {boolean}
 */
const isPartitions = (partitions, inputs) => {
    if (!isObject(partitions) || !Object.keys(partitions).length) {
        return false;
    }
    const known = isInputs(inputs) ? inputs : [];
    return Object.keys(partitions).every((name) => {
        const input = known.find((one) => one.name === name);
        const starts = partitions[name];
        return !!input && isListOf(starts, 1, 10, (start) => isInRange(start, input.min + 1, input.max))
            && starts.every((start, i) => i === 0 || start > starts[i - 1]);
    });
};

const isAction = (action, count) => isObject(action) && onlyKeys(action, ['name', 'when'])
    && isText(action.name, 1, 100) && parseBool(action.when, count) !== null;

const isParameter = (parameter) => isObject(parameter) && onlyKeys(parameter, ['name', 'values'])
    && isText(parameter.name, 1, 50) && isListOf(parameter.values, 2, 6, (value) => isText(value, 1, 50));

/** The keys of each kind of design task, and what its content must be. */
const DESIGN_KINDS = {
    'mutation_kill': {
        keys: ['mutants', 'maxTests', 'killAtLeast', 'hidden'],
        test: (task) => isInRange(task.mutants, 1, 64) && isInRange(task.maxTests, 1, 200)
            && isInRange(task.killAtLeast, 1, task.mutants),
    },
    'bva': {
        keys: ['partitions', 'maxTests', 'hidden'],
        test: (task, inputs) => isInRange(task.maxTests, 1, 200) && isPartitions(task.partitions, inputs),
    },
    'table': {
        keys: ['conditions', 'actions', 'impossible', 'form', 'maxRules'],
        test: (task) => isListOf(task.conditions, 1, 6, (name) => isText(name, 1, 100))
            && isListOf(task.actions, 1, 6, (action) => isAction(action, task.conditions.length))
            && (!has(task, 'impossible') || parseBool(task.impossible, task.conditions.length) !== null)
            && (!has(task, 'form') || task.form === 'table' || task.form === 'graph')
            && (!has(task, 'maxRules') || isInRange(task.maxRules, 1, 64)),
    },
    'pairwise': {
        keys: ['parameters', 'maxCases'],
        test: (task) => isListOf(task.parameters, 2, 8, isParameter) && isInRange(task.maxCases, 1, 200),
    },
};

/**
 * The task of the design module.
 *
 * @param {*} task
 * @param {*} inputs the inputs of the same scenario
 * @returns {boolean}
 */
const isDesignTask = (task, inputs) => {
    if (!isObject(task) || typeof task.kind !== 'string' || !has(DESIGN_KINDS, task.kind)) {
        return false;
    }
    const {keys, test} = DESIGN_KINDS[task.kind];
    return onlyKeys(task, ['kind', 'spec', ...keys]) && (!has(task, 'spec') || isText(task.spec, 0, 2000))
        && (!has(task, 'hidden') || typeof task.hidden === 'boolean') && test(task, inputs);
};

/**
 * A list of 1 to max words.
 *
 * @param {*} list
 * @param {number} max
 * @returns {boolean}
 */
const isWords = (list, max) => isListOf(list, 1, max, (word) => isText(word, 1, 50));

/** The keys each type of field of a document may have, besides id, label, type and hint. */
const FIELD_KEYS = {
    text: ['min', 'any', 'forbid'],
    select: ['options', 'answer'],
    number: ['answer', 'tolerance'],
    steps: ['min', 'max', 'any', 'forbid', 'vague'],
};

/**
 * The parts of a field of a document that depend on its type.
 *
 * @param {Object} field
 * @returns {boolean}
 */
const isFieldContent = (field) => {
    const common = (!has(field, 'any') || isListOf(field.any, 1, 6, (group) => isWords(group, 8)))
        && (!has(field, 'forbid') || isWords(field.forbid, 8));
    if (field.type === 'text') {
        return common && (!has(field, 'min') || isInRange(field.min, 1, 2000));
    }
    if (field.type === 'select') {
        return isListOf(field.options, 2, 8, (option) => isText(option, 1, 200))
            && isInRange(field.answer, 0, field.options.length - 1);
    }
    if (field.type === 'number') {
        return isInRange(field.answer, -1000000000, 1000000000)
            && (!has(field, 'tolerance') || isInRange(field.tolerance, 0, 1000000));
    }
    const min = has(field, 'min') ? field.min : 2;
    return common && isInRange(min, 1, 20) && (!has(field, 'max') || isInRange(field.max, min, 30))
        && (!has(field, 'vague') || isWords(field.vague, 20));
};

/**
 * One field of a document task.
 *
 * @param {*} field
 * @returns {boolean}
 */
const isDocField = (field) => isObject(field) && typeof field.type === 'string' && FIELD_TYPES.includes(field.type)
    && onlyKeys(field, ['id', 'label', 'type', 'hint', ...FIELD_KEYS[field.type]])
    && typeof field.id === 'string' && NAME.test(field.id) && isText(field.label, 1, 200)
    && (!has(field, 'hint') || isText(field.hint, 0, 300)) && isFieldContent(field);

/** What each kind of document task needs of its fields. */
const DOC_NEEDS = {
    'test_plan': (fields) => fields.some((field) => field.type === 'steps'),
    'bug_report': (fields) => fields.some((field) => field.type === 'text'),
    pyramid: (fields) => fields.some((field) => field.type === 'number'),
    cards: (fields) => fields.length >= 2 && fields.every((field) => field.type === 'select'),
};

/**
 * The task of the document module: a kind and fields with different ids.
 *
 * @param {*} task
 * @returns {boolean}
 */
const isDocumentTask = (task) => isObject(task) && onlyKeys(task, ['kind', 'spec', 'fields'])
    && DOC_KINDS.includes(task.kind) && (!has(task, 'spec') || isText(task.spec, 0, 2000))
    && isListOf(task.fields, 1, 16, isDocField)
    && new Set(task.fields.map((field) => field.id)).size === task.fields.length && DOC_NEEDS[task.kind](task.fields);

/**
 * A program under test: TL whose first function takes the inputs in their order.
 *
 * @param {*} program
 * @param {*} inputs the inputs of the same scenario
 * @returns {boolean}
 */
const isProgram = (program, inputs) => {
    if (!isText(program, 1, 20000)) {
        return false;
    }
    const functions = parse(program).program;
    if (!functions) {
        return false;
    }
    const params = functions[0].params;
    return !isInputs(inputs)
        || (params.length === inputs.length && inputs.every((input, i) => input.name === params[i]));
};

/**
 * The task of the coverage module: the program must have something of the criterion to cover.
 *
 * @param {*} task
 * @param {*} program the program of the same scenario
 * @returns {boolean}
 */
const isCoverageTask = (task, program) => {
    if (!isObject(task) || !onlyKeys(task, ['criterion', 'target', 'maxTests', 'spec'])
            || !CRITERIA.includes(task.criterion) || !isInRange(task.maxTests, 1, 200)
            || (has(task, 'target') && !isInRange(task.target, 1, 100))
            || (has(task, 'spec') && !isText(task.spec, 0, 2000))) {
        return false;
    }
    const functions = isText(program, 1, 20000) ? parse(program).program : null;
    if (!functions) {
        return true;
    }
    const items = analyse(functions).items[task.criterion];
    return !!items && items.length > 0;
};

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
    // The modules api, web and load are unit testing of a service, of an application and of a server: the model is the file
    // src/service.js, src/app.js or src/system.js.
    const model = {api: 'src/service.js', web: 'src/app.js', load: 'src/system.js'}[config.module] || null;
    const jest = config.module === 'jest' || model !== null;
    const field = (key, required, test) => {
        if (has(config, key) ? !test(config[key]) : required) {
            errors.push(key);
        }
    };
    // Without a task the design is about mutants.
    const kind = isObject(config.task) ? config.task.kind : 'mutation_kill';
    const coverage = config.module === 'coverage';
    const hasInputs = coverage || design && kind !== 'table' && kind !== 'pairwise';
    field('program', coverage || hasInputs && kind !== 'bva',
        (v) => (design || coverage ? isProgram(v, config.inputs) : isText(v, 1, 20000)));
    field('inputs', hasInputs, isInputs);
    field('files', jest, (v) => isFiles(v) && (model === null || has(v, model)));
    const jestTask = (v) => isJestTask(v, config.files);
    const taskTests = {
        design: (v) => isDesignTask(v, config.inputs),
        coverage: (v) => isCoverageTask(v, config.program),
        jest: jestTask,
        api: jestTask,
        web: jestTask,
        load: jestTask,
        document: isDocumentTask,
    };
    field('task', coverage || config.module === 'document', has(taskTests, config.module) ? taskTests[config.module] : isObject);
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
