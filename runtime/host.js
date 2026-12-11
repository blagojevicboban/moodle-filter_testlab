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
 * The program the CodeLab runner starts (node prog.js) to grade a response. Standard input is JSON with the scripts of
 * the runtime (sources: acorn, transform, build, cover, jest and, for the modules api, web and load, service, web and load) and the response (check, config, files); the output is one line
 * of JSON, the result of testlabBuild.judge().
 *
 * Every variant of the code runs in a vm context of its own, without process, require, eval or timers of Node.js. The
 * files of the student never see the other variants and cannot write the result.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
'use strict';

const vm = require('vm');

// A promise of a file that rejects without a handler must not end the process.
process.on('unhandledRejection', () => undefined);

const load = (source) => {
    const module = {exports: {}};
    new Function('module', 'exports', source).call(globalThis, module, module.exports);
    return module.exports;
};

const main = async(input) => {
    const acorn = load(input.sources.acorn);
    load(input.sources.transform);
    load(input.sources.build);
    load(input.sources.cover);
    const build = globalThis.testlabBuild;
    const transform = globalThis.testlabTransform.transform;
    const engine = new vm.Script(input.sources.jest, {filename: 'jest.js'});
    // The simulated web service of the module api; the other modules do not send it.
    const service = input.sources.service ? new vm.Script(input.sources.service, {filename: 'service.js'}) : null;
    // The simulated web application of the module web.
    const web = input.sources.web ? new vm.Script(input.sources.web, {filename: 'web.js'}) : null;
    // The load simulator of the module load.
    const sim = input.sources.load ? new vm.Script(input.sources.load, {filename: 'load.js'}) : null;
    const seed = (input.config.meta && input.config.meta.seed) || 0;
    let quickest = null;

    const run = async(files, timeout, coverage) => {
        const {scripts, errors} = build.prepare(transform, acorn, files, coverage ? globalThis.testlabCover : null);
        if (errors.length) {
            return build.broken(errors);
        }
        const context = vm.createContext(Object.create(null),
            {codeGeneration: {strings: false, wasm: false}, microtaskMode: 'afterEvaluate'});
        engine.runInContext(context);
        if (service) {
            service.runInContext(context);
        }
        if (web) {
            web.runInContext(context);
        }
        if (sim) {
            sim.runInContext(context);
        }
        for (const {path, code} of scripts) {
            try {
                new vm.Script(code, {filename: path}).runInContext(context);
            } catch (e) {
                return build.broken([{file: path, message: String(e.message)}]);
            }
        }
        // A variant gets ten times what the first run took, so that endless loops do not use up the time of the others.
        const limit = quickest === null ? timeout : Math.min(timeout, Math.max(500, quickest * 10));
        const started = Date.now();
        try {
            // The whole suite runs in the microtasks of this one evaluation, so the limit covers it.
            vm.runInContext(`__testlab.start({seed: ${Number(seed) >>> 0}})`, context, {timeout: limit});
        } catch (e) {
            return Object.assign(build.broken([]), {timeout: true});
        }
        quickest = quickest === null ? Date.now() - started : quickest;
        const text = vm.runInContext('__testlab_result', context);
        return text ? JSON.parse(text) : Object.assign(build.broken([]), {timeout: true});
    };

    const result = await build.judge(input.check, input.config, input.files, run);
    process.stdout.write(JSON.stringify(result) + '\n');
};

let stdin = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
    stdin += chunk;
});
process.stdin.on('end', () => main(JSON.parse(stdin)));
