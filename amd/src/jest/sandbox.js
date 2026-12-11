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
 * Runs the files of an exercise in the browser: a Worker inside a hidden iframe with sandbox="allow-scripts" and a policy
 * without network. The files of a student therefore cannot reach the page or the session of whoever views them, and an
 * endless loop is ended with the Worker.
 *
 * The framework, the transform and the grading logic are the plain scripts of runtime/, the same as on the CodeLab runner.
 *
 * @module     filter_testlab/jest/sandbox
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** The policy of the frame, inherited by its Worker. default-src 'none' covers connect-src and the rest. */
const CSP = "default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:";

/** Time a Worker gets to start, beside the time limit of the tests. */
const STARTUP_MS = 2000;

/** The script of the frame: one Worker for each run. */
const FRAME = `window.addEventListener('message', function(e) {
    if (e.source !== window.parent || !e.data || !e.data.code) { return; }
    var id = e.data.id;
    var url = URL.createObjectURL(new Blob([e.data.code], {type: 'text/javascript'}));
    var worker = new Worker(url);
    var timer = null;
    var end = function(answer) {
        clearTimeout(timer);
        worker.terminate();
        URL.revokeObjectURL(url);
        answer.testlab = id;
        window.parent.postMessage(answer, '*');
    };
    timer = setTimeout(function() { end({timeout: true}); }, e.data.timeout);
    worker.onmessage = function(m) { end({report: String(m.data)}); };
    worker.onerror = function(event) {
        event.preventDefault();
        end({error: String(event.message || 'Error')});
    };
});`;

let runtime = null;

/** The check that grades a module (the others are graded as a jest suite). */
const CHECKS = {api: 'api_test', web: 'web_test', load: 'load_find'};

/**
 * Load a plain script of the plugin that registers itself as an AMD module.
 *
 * @param {string} path in the folder of filter_testlab
 * @returns {Promise<*>}
 */
const requireFile = (path) => new Promise((resolve, reject) => {
    window.require([`${M.cfg.wwwroot}/filter/testlab/${path}?v=${M.cfg.jsrev}`], resolve, reject);
});

/**
 * A script of the plugin as text.
 *
 * @param {string} path in the folder of filter_testlab
 * @returns {Promise<string>}
 */
const fetchFile = (path) => fetch(`${M.cfg.wwwroot}/filter/testlab/${path}?v=${M.cfg.jsrev}`).then((response) => {
    if (!response.ok) {
        throw new Error(`${path}: ${response.status}`);
    }
    return response.text();
});

/**
 * The parts of the runtime: the parser, the transform, the grading logic, coverage and the sources of the framework and of
 * the simulated web service.
 *
 * @returns {Promise<{acorn: Object, transform: Function, build: Object, cover: Object, engine: string, service: string}>}
 */
export const loadRuntime = () => {
    if (!runtime) {
        runtime = Promise.all([
            requireFile('thirdparty/acorn/acorn.js'),
            requireFile('runtime/transform.js'),
            requireFile('runtime/build.js'),
            requireFile('runtime/cover.js'),
            fetchFile('runtime/jest.js'),
            fetchFile('runtime/service.js'),
            fetchFile('runtime/web.js'),
            fetchFile('runtime/load.js'),
        ]).then(([acorn, transform, build, cover, engine, service, web, load]) => (
            {acorn, transform: transform.transform, build, cover, engine, service, web, load}));
        runtime.catch(() => {
            runtime = null;
        });
    }
    return runtime;
};

/** One hidden frame that runs the variants of one exercise. */
export class Sandbox {
    /**
     * @param {HTMLElement} container where the hidden frame goes
     */
    constructor(container) {
        this.container = container;
        this.frame = null;
        this.waiting = new Map();
        this.counter = 0;
        window.addEventListener('message', (e) => this.receive(e));
    }

    /**
     * The frame, once loaded.
     *
     * @returns {Promise<HTMLIFrameElement>}
     */
    open() {
        if (!this.frame) {
            this.frame = new Promise((resolve) => {
                const iframe = document.createElement('iframe');
                iframe.setAttribute('sandbox', 'allow-scripts');
                iframe.setAttribute('aria-hidden', 'true');
                iframe.setAttribute('tabindex', '-1');
                iframe.hidden = true;
                iframe.addEventListener('load', () => resolve(iframe), {once: true});
                iframe.srcdoc = `<!DOCTYPE html><html><head><meta http-equiv="Content-Security-Policy" content="${CSP}">`
                    + `<script>${FRAME}</script></head><body></body></html>`;
                this.container.appendChild(iframe);
            });
        }
        return this.frame;
    }

    /**
     * Take the answer of the frame.
     *
     * @param {MessageEvent} e
     */
    receive(e) {
        const resolve = e.data && this.waiting.get(e.data.testlab);
        if (resolve) {
            this.waiting.delete(e.data.testlab);
            resolve(e.data);
        }
    }

    /**
     * Run all tests of the files once.
     *
     * @param {Object<string, string>} files
     * @param {number} seed
     * @param {number} timeout milliseconds
     * @param {boolean} [coverage] measure the coverage of the files under src/
     * @returns {Promise<Object>} the report
     */
    async run(files, seed, timeout, coverage) {
        const {acorn, transform, build, cover, engine, service, web, load} = await loadRuntime();
        const {scripts, errors} = build.prepare(transform, acorn, files, coverage ? cover : null);
        if (errors.length) {
            return build.broken(errors);
        }
        const code = [
            engine,
            service,
            web,
            load,
            ...scripts.map((script) => script.code),
            // The way back is taken before any file runs.
            `(function(send) { self.postMessage = undefined; __testlab.start({seed: ${Number(seed) || 0}}, send); })`
                + '(self.postMessage.bind(self));',
        ].join('\n;\n');
        const iframe = await this.open();
        const id = ++this.counter;
        const answer = await new Promise((resolve) => {
            this.waiting.set(id, resolve);
            iframe.contentWindow.postMessage({id, code, timeout: timeout + STARTUP_MS}, '*');
        });
        if (answer.report) {
            try {
                return JSON.parse(answer.report);
            } catch (e) {
                return build.broken([{file: '', message: 'The report could not be read.'}]);
            }
        }
        return answer.timeout ? Object.assign(build.broken([]), {timeout: true})
            : build.broken([{file: '', message: answer.error}]);
    }

    /**
     * Run the tests, or grade them as the server would.
     *
     * @param {Object} config
     * @param {Object<string, string>} files of the student
     * @param {boolean} check run the mutants too
     * @returns {Promise<{report: Object, grade: Object|null}>}
     */
    async test(config, files, check) {
        const {build} = await loadRuntime();
        const seed = (config.meta && config.meta.seed) || 0;
        const run = (variant, timeout, coverage) => this.run(variant, seed, timeout, coverage);
        if (!check) {
            const timeout = (config.constraints || {}).timeoutMs || 2000;
            // The model of a service, of an application or of a server is data: its coverage says nothing.
            const measured = !['api', 'web', 'load'].includes(config.module);
            return {report: await run(build.merge(config, files), timeout, measured), grade: null};
        }
        const grade = await build.judge(CHECKS[config.module] || 'jest_suite', config, files, run);
        return {report: grade.report, grade};
    }
}
