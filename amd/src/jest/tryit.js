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
 * The form for trying requests against the service of an api exercise. The requests of a session are sent in order to a fresh
 * service, in the same sandbox as the tests, so that its state is the same every time: the answer to the last request is
 * what a test would see after the earlier ones.
 *
 * @module     filter_testlab/jest/tryit
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import Templates from 'core/templates';
import Notification from 'core/notification';
import {getString} from 'core/str';
import {loadRuntime} from './sandbox';

/** Path of the test file that makes the requests. */
const TRY_FILE = 'tests/zz_try.test.js';

/** Longest body kept of an answer, in characters. */
const MAX_BODY = 600;

/** Longest session. */
const MAX_REQUESTS = 30;

/**
 * The headers of a text of lines "Name: value".
 *
 * @param {string} text
 * @returns {Object<string, string>}
 */
export const parseHeaders = (text) => {
    const headers = {};
    text.split('\n').forEach((line) => {
        const at = line.indexOf(':');
        if (at > 0 && line.slice(0, at).trim() !== '') {
            headers[line.slice(0, at).trim()] = line.slice(at + 1).trim();
        }
    });
    return headers;
};

/**
 * The test file that sends the requests and writes each answer as one line of JSON to the log. A token in the body of an
 * answer is kept for the requests after it as {{token}}.
 *
 * @param {Object[]} requests method, url, headers, body (text)
 * @param {string} [env] optional environment name
 * @returns {string}
 */
export const tryScript = (requests, env = '') => [
    "import model from '../src/service';",
    "import {createClient} from 'testlab/api';",
    `const requests = ${JSON.stringify(requests)};`,
    "test('try', async() => {",
    env ? `    const client = createClient(model, {env: ${JSON.stringify(env)}});` : '    const client = createClient(model);',
    '    for (const request of requests) {',
    '        try {',
    '            let body = request.body.trim() === \'\' ? undefined : request.body;',
    '            try {',
    '                body = body === undefined ? undefined : JSON.parse(body);',
    '            } catch (e) {',
    '                // Text that is not JSON goes as it is, and the service answers.',
    '            }',
    '            const res = await client.request({method: request.method, url: request.url, headers: request.headers, body});',
    '            if (res.body && typeof res.body.token === \'string\') {',
    '                client.vars.token = res.body.token;',
    '            }',
    '            const text = res.text.length > ' + MAX_BODY + ' ? res.text.slice(0, ' + MAX_BODY + ") + '...' : res.text;",
    '            console.log(JSON.stringify({status: res.status, statusText: res.statusText, headers: res.headers,',
    '                body: text, time: res.time}));',
    '        } catch (e) {',
    '            console.log(JSON.stringify({error: String(e.message)}));',
    '        }',
    '    }',
    '});',
    '',
].join('\n');

/**
 * Convert a session of tried API requests into a Jest test snippet.
 *
 * @param {Object[]} requests
 * @param {string} [env]
 * @returns {string}
 */
export const apiTestCode = (requests, env = '') => {
    const lines = [
        "import model from '../src/service';",
        "import {createClient} from 'testlab/api';",
        '',
        "test('recorded api session', async() => {",
        env ? `    const client = createClient(model, {env: ${JSON.stringify(env)}});` : '    const client = createClient(model);',
    ];
    requests.forEach((req, idx) => {
        const opts = {};
        if (req.headers && Object.keys(req.headers).length) {
            opts.headers = req.headers;
        }
        let body;
        if (req.body && req.body.trim() !== '') {
            try {
                body = JSON.parse(req.body);
            } catch (e) {
                body = req.body;
            }
        }
        const payload = {method: req.method, url: req.url, ...opts, ...(body !== undefined ? {body} : {})};
        lines.push(`    const res${idx + 1} = await client.request(${JSON.stringify(payload)});`);
        lines.push(`    expect(res${idx + 1}.status).toBeDefined();`);
    });
    lines.push('});', '');
    return lines.join('\n');
};

/**
 * Make the form of the root work.
 *
 * @param {HTMLElement} root the workspace
 * @param {Object} config the scenario
 * @param {Object} sandbox
 * @param {Function} files returns the files of the student
 * @param {Function} [onInsert] inserts generated test code into the editor
 */
export const mountTry = (root, config, sandbox, files, onInsert) => {
    const form = root.querySelector('[data-region="try"]');
    if (!form) {
        return;
    }
    const field = (name) => form.querySelector(`[data-field="${name}"]`);
    const transcript = form.querySelector('[data-region="transcript"]');
    const sent = [];
    // The text has the braces of the variable in it, which a template would take for its own.
    getString('try_hint', 'filter_testlab', '{{token}}').then((text) => {
        form.querySelector('[data-region="hint"]').textContent = text;
        return text;
    }).catch(Notification.exception);
    let busy = false;

    const show = async(entries) => {
        const {html, js} = await Templates.renderForPromise('filter_testlab/tryresult', {
            empty: entries.length === 0,
            caninsert: Boolean(onInsert) && entries.length > 0,
            entries: entries.map((entry, i) => Object.assign({open: i === entries.length - 1}, entry)),
        });
        await Templates.replaceNodeContents(transcript, html, js);
    };

    const entryOf = (request, line) => {
        let answer = null;
        try {
            answer = JSON.parse(line);
        } catch (e) {
            answer = null;
        }
        const base = {method: request.method, url: request.url};
        if (!answer || answer.error !== undefined) {
            return Object.assign(base, {error: answer ? answer.error : '?'});
        }
        return Object.assign(base, {
            status: answer.status,
            statustext: answer.statusText,
            good: answer.status >= 200 && answer.status < 300,
            time: answer.time,
            headers: Object.keys(answer.headers).map((name) => `${name}: ${answer.headers[name]}`).join('\n'),
            body: answer.body,
        });
    };

    const send = async() => {
        if (busy) {
            return;
        }
        if (sent.length >= MAX_REQUESTS) {
            sent.shift();
        }
        sent.push({method: field('method').value, url: field('url').value.trim(), headers: parseHeaders(field('headers').value),
            body: field('body').value});
        busy = true;
        form.setAttribute('aria-busy', 'true');
        try {
            const {build} = await loadRuntime();
            const merged = build.merge(config, files());
            Object.keys(merged).filter((path) => path.startsWith('tests/')).forEach((path) => {
                delete merged[path];
            });
            const env = field('env') ? field('env').value.trim() : '';
            merged[TRY_FILE] = tryScript(sent, env);
            const report = await sandbox.run(merged, (config.meta && config.meta.seed) || 0,
                (config.constraints || {}).timeoutMs || 2000);
            const lines = report.logs || [];
            if (report.errors.length || report.timeout) {
                const message = report.timeout ? await getString('reason_timeout', 'filter_testlab')
                    : report.errors[0].message;
                await show(sent.map((request) => Object.assign({}, request, {error: message})));
            } else {
                await show(sent.map((request, i) => entryOf(request, lines[i])));
            }
        } catch (error) {
            Notification.exception(error);
        }
        busy = false;
        form.setAttribute('aria-busy', 'false');
    };

    form.addEventListener('click', (e) => {
        const button = e.target.closest('[data-action]');
        if (!button) {
            return;
        }
        const action = button.getAttribute('data-action');
        if (action === 'clear') {
            sent.length = 0;
            show([]);
        } else if (action === 'insertapi' && onInsert && sent.length) {
            const env = field('env') ? field('env').value.trim() : '';
            onInsert(apiTestCode(sent, env));
        } else if (action === 'send') {
            send();
        }
    });
    form.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && e.target === field('url')) {
            e.preventDefault();
            send();
        }
    });
};
