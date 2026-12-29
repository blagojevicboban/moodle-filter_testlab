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
 * The simulated web application: locators, actions, assertions that wait, and the grading of web tests.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {run} from './harness.mjs';

const APP = `const {h} = require('testlab/web');
module.exports = {
    title: 'Demo',
    start: '/login',
    state: () => ({user: '', error: '', items: [], done: false, loading: false}),
    routes: {
        '/login': {
            title: 'Sign in',
            view: (s, app) => h('main', {},
                h('h1', {}, 'Sign in'),
                s.error ? h('p', {role: 'alert', class: 'error'}, s.error) : null,
                h('form', {onsubmit: (st, a, ev) => {
                    if (!ev.values.name) { st.error = 'Name is required'; return; }
                    st.user = ev.values.name; st.error = ''; a.goto('/home');
                }},
                    h('label', {for: 'name'}, 'Name'),
                    h('input', {id: 'name', name: 'name', placeholder: 'Your name'}),
                    h('label', {}, h('input', {type: 'checkbox', name: 'remember', bind: 'remember'}), 'Remember me'),
                    h('button', {'data-testid': 'go'}, 'Log in'))),
        },
        '/home': {
            enter: (s, app) => { if (!s.user) { app.goto('/login'); } },
            view: (s, app) => h('main', {},
                h('h1', {}, 'Hello ' + s.user),
                h('button', {onclick: (st, a) => { st.loading = true; a.after(300, (x) => { x.loading = false; x.done = true; }); }}, 'Load'),
                s.loading ? h('p', {}, 'Loading...') : null,
                s.done ? h('p', {id: 'done'}, 'Loaded') : null,
                h('p', {hidden: true, id: 'secret'}, 'Secret'),
                h('ul', {}, ['a', 'b', 'c'].map((x) => h('li', {class: 'row'}, x, h('button', {'aria-label': 'Remove ' + x}, 'x')))),
                h('a', {href: '/items/7'}, 'Item seven'),
                h('select', {name: 'size', 'aria-label': 'Size'}, h('option', {value: 's'}, 'Small'), h('option', {value: 'l'}, 'Large'))),
        },
        '/items/:id': (s, app) => h('main', {}, h('h1', {}, 'Item ' + app.params.id)),
    },
};
`;
const HEAD = `import app from '../src/app';
import {launch} from 'testlab/web';
`;
const web = (body) => run(HEAD + body, {'src/app.js': APP});
const outcome = (report) => report.tests.map((t) => `${t.name}:${t.status}`);

test('locators, actions and assertions work, and the page moves between routes', () => {
    const report = web(`
test('login flow', async() => {
    const page = launch(app);
    await expect(page).toHaveURL('/login');
    await expect(page).toHaveTitle('Sign in');
    await page.getByTestId('go').click();
    await expect(page.getByRole('alert')).toHaveText('Name is required');
    await page.getByLabel('Name').fill('Ana');
    await page.getByRole('checkbox', {name: 'Remember me'}).check();
    await expect(page.getByLabel('Remember me')).toBeChecked();
    await page.getByRole('button', {name: 'Log in'}).click();
    await expect(page).toHaveURL(/home$/);
    await expect(page.getByRole('heading', {level: 1})).toHaveText('Hello Ana');
    await expect(page.locator('li.row')).toHaveCount(3);
    await expect(page.locator('#secret')).toBeHidden();
    await expect(page.locator('li:nth-child(2) button')).toHaveAttribute('aria-label', 'Remove b');
    await page.getByRole('link', {name: 'Item seven'}).click();
    await expect(page.getByRole('heading')).toHaveText('Item 7');
    await expect(page).toHaveURL('http://localhost:3000/items/7');
});
test('guard sends a visitor to the login page', async() => {
    const page = launch(app);
    await page.goto('/home');
    await expect(page).toHaveURL('/login');
});
`);
    assert.deepEqual(outcome(report), ['login flow:pass', 'guard sends a visitor to the login page:pass']);
});

test('assertions and actions wait for the timers of the application in virtual time', () => {
    const report = web(`
test('auto wait', async() => {
    const page = launch(app);
    await page.getByLabel('Name').fill('Ana');
    await page.getByRole('button', {name: 'Log in'}).click();
    await page.getByRole('button', {name: 'Load'}).click();
    await expect(page.getByText('Loading...')).toBeVisible();
    await expect(page.locator('#done')).toBeVisible();
    await expect(page.getByText('Loading...')).toBeHidden();
    await expect(page.getByText('Loading...')).not.toBeVisible();
});
test('short timeout fails', async() => {
    const page = launch(app);
    await page.getByLabel('Name').fill('Ana');
    await page.getByRole('button', {name: 'Log in'}).click();
    await page.getByRole('button', {name: 'Load'}).click();
    await expect(page.locator('#done')).toBeVisible({timeout: 100});
});
test('not waits until it stops holding', async() => {
    const page = launch(app);
    await page.getByLabel('Name').fill('Ana');
    await page.getByRole('button', {name: 'Log in'}).click();
    await page.getByRole('button', {name: 'Load'}).click();
    await expect(page.getByText('Loading...')).not.toBeVisible();
});
`);
    assert.deepEqual(outcome(report), ['auto wait:pass', 'short timeout fails:fail', 'not waits until it stops holding:pass']);
    assert.match(report.tests[1].message || report.tests[1].error || JSON.stringify(report.tests[1]), /to be visible/);
});

test('strict mode, hidden elements and missing elements are errors with the page in the message', () => {
    const report = web(`
test('strict', async() => {
    const page = launch(app);
    await page.getByLabel('Name').fill('Ana');
    await page.getByRole('button', {name: 'Log in'}).click();
    await page.locator('li').click();
});
test('not visible', async() => {
    const page = launch(app);
    await page.getByLabel('Name').fill('Ana');
    await page.getByRole('button', {name: 'Log in'}).click();
    page.setDefaultTimeout(200);
    await page.locator('#secret').click();
});
test('select', async() => {
    const page = launch(app);
    await page.getByLabel('Name').fill('Ana');
    await page.getByRole('button', {name: 'Log in'}).click();
    await page.getByLabel('Size').selectOption('l');
    await expect(page.getByLabel('Size')).toHaveValue('l');
    await page.getByLabel('Size').selectOption({label: 'Small'});
    await expect(page.getByLabel('Size')).toHaveValue('s');
    await expect(page.getByRole('listitem')).toHaveText(['ax', 'bx', 'cx']);
    await expect(page.getByRole('button', {name: 'Remove b'})).toHaveCount(1);
});
`);
    assert.deepEqual(outcome(report), ['strict:fail', 'not visible:fail', 'select:pass']);
    const text = JSON.stringify(report.tests[0]);
    assert.match(text, /Strict mode violation/);
    assert.match(JSON.stringify(report.tests[1]), /not visible/);
    assert.match(JSON.stringify(report.tests[1]), /Page http/);
});

test('reload loses the state but not the storage; css selectors', () => {
    const report = web(`
test('reload', async() => {
    const page = launch(app);
    await page.getByLabel('Name').fill('Ana');
    await page.getByRole('button', {name: 'Log in'}).click();
    await expect(page).toHaveURL('/home');
    await page.reload();
    await expect(page).toHaveURL('/login');
});
test('selectors', async() => {
    const page = launch(app);
    expect(await page.locator('form > label').count()).toBe(2);
    expect(await page.locator('main h1, form button').count()).toBe(2);
    expect(await page.locator('input[name=name]').count()).toBe(1);
    expect(await page.locator('input[placeholder^="Your"]').count()).toBe(1);
    expect(await page.getByPlaceholder('your name').count()).toBe(1);
    expect(await page.locator('button:has-text("log")').count()).toBe(1);
    expect(() => page.locator('a ~ b')).toThrow();
});
`);
    assert.deepEqual(outcome(report), ['reload:pass', 'selectors:pass']);
});

import {PRESETS, presetById} from '../../amd/src/presets.js';
import {parseConfig} from '../../amd/src/schema.js';
import {grade} from './harness.mjs';

test('the presets of the module are valid and their starting tests do not get the full mark', () => {
    const presets = PRESETS.filter((p) => p.module === 'web');
    assert.deepEqual(presets.map((p) => p.preset), ['web-login', 'web-todo', 'web-wait', 'web-auth', 'web-nav']);
    for (const preset of presets) {
        assert.deepEqual(parseConfig(JSON.stringify(preset)).errors, [], preset.preset);
        const result = grade('web_test', preset, {});
        assert.deepEqual([preset.preset, result.reason, result.fraction < 1], [preset.preset, '', true]);
    }
});

test('a scenario of the module web needs the model of the application', () => {
    const login = presetById('web-login');
    delete login.files['src/app.js'];
    assert.ok(parseConfig(JSON.stringify(login)).errors.includes('files'));
});

const solve = (id, testSource) => {
    const preset = presetById(id);
    const path = Object.keys(preset.files).find((file) => file.startsWith('tests/'));
    return grade('web_test', preset, {[path]: testSource});
};

test('the login preset: a good suite kills its mutants', () => {
    const result = solve('web-login', `${HEAD}
const signIn = async(page, name, password) => {
    await page.getByLabel('Username').fill(name);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', {name: 'Sign in'}).click();
};
test('valid login', async() => {
    const page = launch(app);
    await signIn(page, 'ana', 'secret1');
    await expect(page).toHaveURL('/dashboard');
    await expect(page.getByRole('heading')).toHaveText('Welcome, ana');
});
test('empty username', async() => {
    const page = launch(app);
    await signIn(page, '', 'secret1');
    await expect(page.getByRole('alert')).toHaveText('Username is required');
    await expect(page).toHaveURL('/login');
});
test('wrong password', async() => {
    const page = launch(app);
    await signIn(page, 'ana', 'nope');
    await expect(page.getByRole('alert')).toHaveText('Wrong username or password');
    await expect(page.getByRole('alert')).toBeVisible();
});
test('the dashboard needs a login', async() => {
    const page = launch(app);
    await page.goto('/dashboard');
    await expect(page).toHaveURL('/login');
});
test('logout', async() => {
    const page = launch(app);
    await signIn(page, 'ana', 'secret1');
    await page.getByRole('button', {name: 'Log out'}).click();
    await expect(page).toHaveURL('/login');
    await page.goto('/dashboard');
    await expect(page).toHaveURL('/login');
});
`);
    assert.deepEqual([result.reason, result.fraction >= 6 / 7], ['', true]);
});

test('the tasks preset: a good suite kills its mutants', () => {
    const result = solve('web-todo', `${HEAD}
const add = async(page, text) => {
    await page.getByLabel('New task').fill(text);
    await page.getByRole('button', {name: 'Add'}).click();
};
test('add, trim and clear the field', async() => {
    const page = launch(app);
    await add(page, 'Walk');
    await expect(page.getByRole('listitem')).toHaveCount(2);
    await expect(page.getByLabel('New task')).toHaveValue('');
    await add(page, '   ');
    await expect(page.getByRole('listitem')).toHaveCount(2);
});
test('counter and done', async() => {
    const page = launch(app);
    await add(page, 'Walk');
    await expect(page.getByTestId('left')).toHaveText('2 left');
    await page.getByRole('checkbox', {name: 'Done: Walk'}).check();
    await expect(page.getByTestId('left')).toHaveText('1 left');
    await page.getByRole('checkbox', {name: 'Done: Walk'}).uncheck();
    await expect(page.getByTestId('left')).toHaveText('2 left');
});
test('delete the right one', async() => {
    const page = launch(app);
    await add(page, 'Walk');
    await page.getByRole('button', {name: 'Delete Buy milk'}).click();
    await expect(page.getByText('Buy milk')).toHaveCount(0);
    await expect(page.getByText('Walk')).toBeVisible();
});
test('filter and empty text', async() => {
    const page = launch(app);
    await page.getByRole('checkbox', {name: 'Done: Buy milk'}).check();
    await page.getByLabel('Filter').selectOption('active');
    await expect(page.getByRole('listitem')).toHaveCount(0);
    await expect(page.locator('#empty')).toBeVisible();
    await page.getByLabel('Filter').selectOption('done');
    await expect(page.getByRole('listitem')).toHaveCount(1);
});
`);
    assert.deepEqual([result.reason, result.fraction >= 6 / 7], ['', true]);
});

test('the waiting preset: a good suite kills its mutants', () => {
    const result = solve('web-wait', `${HEAD}
test('saving', async() => {
    const page = launch(app);
    await page.getByLabel('Display name').fill('Marko');
    const save = page.getByRole('button', {name: 'Save'});
    await save.click();
    await expect(page.getByRole('button', {name: 'Saving...'})).toBeDisabled();
    await expect(page.getByRole('status')).toHaveText('Saved Marko');
    await expect(page.getByRole('button', {name: 'Save'})).toBeEnabled();
});
test('the message goes away after three seconds', async() => {
    const page = launch(app);
    await page.getByRole('button', {name: 'Save'}).click();
    await expect(page.getByRole('status')).toBeVisible();
    await page.waitForTimeout(2900);
    await expect(page.getByRole('status')).toBeVisible({timeout: 0});
    await expect(page.getByRole('status')).toBeHidden({timeout: 500});
});
test('not saved yet', async() => {
    const page = launch(app);
    await page.getByRole('button', {name: 'Save'}).click();
    await expect(page.getByRole('status')).toBeHidden({timeout: 100});
    await expect(page.getByRole('status')).toBeVisible({timeout: 1000});
});
`);
    assert.deepEqual([result.reason, result.fraction >= 5 / 6], ['', true]);
});

test('the auth and nav web presets kill their mutants', () => {
    const auth = solve('web-auth', `${HEAD}
test('guard, validation, reload persistence and logout', async() => {
    const page = launch(app);
    await page.goto('/account');
    await expect(page).toHaveURL('/login');
    await page.getByRole('button', {name: 'Sign in'}).click();
    await expect(page.getByRole('alert')).toHaveText('Username required');
    await page.getByLabel('Username').fill('milan');
    await page.getByLabel('Password').fill('wrong');
    await page.getByRole('button', {name: 'Sign in'}).click();
    await expect(page.getByRole('alert')).toHaveText('Invalid credentials');
    await page.getByLabel('Password').fill('pass123');
    await page.getByRole('button', {name: 'Sign in'}).click();
    await expect(page).toHaveURL('/account');
    await page.reload();
    await expect(page).toHaveURL('/account');
    await page.getByRole('button', {name: 'Log out'}).click();
    await expect(page).toHaveURL('/login');
    await page.goto('/account');
    await expect(page).toHaveURL('/login');
});
`);
    assert.deepEqual([auth.reason, auth.fraction, auth.killed], ['', 1, 5]);

    const nav = solve('web-nav', `${HEAD}
test('navigation, route params, back and 404', async() => {
    const page = launch(app);
    await page.getByRole('link', {name: 'Keyboard'}).click();
    await expect(page.getByTestId('price')).toHaveText('4500 RSD');
    await page.getByRole('button', {name: 'Back'}).click();
    await expect(page).toHaveURL('/');
    await page.getByRole('link', {name: 'Mouse'}).click();
    await expect(page).toHaveURL('/products/2');
    await page.goto('/products/99');
    await expect(page.getByRole('heading')).toHaveText('Product not found');
});
`);
    assert.deepEqual([nav.reason, nav.fraction, nav.killed], ['', 1, 4]);
});

// The panel that drives the page is an AMD module (it imports Moodle's core): its pure part is taken out of the source.
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {insertSnippet} from '../../amd/src/jest/insert.js';
const panelSource = readFileSync(new URL('../../amd/src/jest/webtry.js', import.meta.url), 'utf8');
const pure = panelSource.slice(panelSource.indexOf('const quote'), panelSource.indexOf('/**\n * Make the panel'))
    .replace(/export const/g, 'const');
const panel = vm.runInNewContext(`${pure}\n({locatorCode, stepCode, testCode, tryScript, readStates});`);

test('the panel writes the steps as the code of a test', () => {
    assert.equal(panel.locatorCode('role', 'button: Log in'), "page.getByRole('button', {name: 'Log in'})");
    assert.equal(panel.locatorCode('role', 'heading'), "page.getByRole('heading')");
    assert.equal(panel.locatorCode('css', "a[title='x']"), "page.locator('a[title=\\'x\\']')");
    assert.equal(panel.stepCode({action: 'fill', kind: 'label', locator: 'Name', value: "O'Neil"}),
        "await page.getByLabel('Name').fill('O\\'Neil');");
    assert.equal(panel.stepCode({action: 'goto', value: '/home'}), "await page.goto('/home');");
    const steps = [{action: 'click', kind: 'text', locator: 'Load', value: ''}];
    assert.match(panel.testCode(steps), /launch\(app\);\n {4}await page\.getByText\('Load'\)\.click\(\);\n\}\);/);
});

test('the panel replays the steps on a fresh page and logs the page after each one', () => {
    const steps = [
        {action: 'fill', kind: 'label', locator: 'Name', value: 'Ana'},
        {action: 'click', kind: 'role', locator: 'button: Nope', value: ''},
        {action: 'click', kind: 'role', locator: 'button: Log in', value: ''},
    ];
    const report = run(panel.tryScript(steps), {'src/app.js': APP}, {});
    assert.deepEqual(report.errors, []);
    const lines = [...panel.readStates(report.logs)];
    assert.equal(lines.length, 4);
    assert.deepEqual(lines.map((line) => line.error === ''), [true, true, false, true]);
    assert.match(lines[2].error, /Timeout/);
    assert.match(lines[3].url, /\/home$/);
    assert.match(lines[3].snapshot, /"Hello Ana"/);
});

test('the panel shows the first page of every ready web exercise, also a long one', () => {
    PRESETS.filter((config) => config.module === 'web').forEach((config) => {
        const report = run(panel.tryScript([]), {'src/app.js': config.files['src/app.js']}, {});
        const states = panel.readStates(['the application logs', ...report.logs]);
        assert.equal(states.length, 1, config.preset);
        assert.match(states[0].html, /^<[a-z]/, config.preset);
    });
});

test('many long pages fit in the log: the oldest ones lose the preview', () => {
    const steps = Array.from({length: 30}, () => ({action: 'goto', value: '/'}));
    const app = PRESETS.find((config) => config.preset === 'web-todo').files['src/app.js'];
    const states = panel.readStates(run(panel.tryScript(steps), {'src/app.js': app}, {}).logs);
    assert.equal(states.length, 31);
    assert.notEqual(states[30].html, '');
});

test('generated code can be inserted into the tests of every ready exercise, twice', () => {
    const pureOf = (file, from, to, names) => {
        const text = readFileSync(new URL(`../../amd/src/jest/${file}.js`, import.meta.url), 'utf8');
        return vm.runInNewContext(`${text.slice(text.indexOf(from), text.indexOf(to)).replace(/export const/g, 'const')}
({${names}});`);
    };
    const api = pureOf('tryit', '/**\n * Convert a session', '/**\n * Make the form', 'apiTestCode');
    const load = pureOf('loadtry', 'const quote', '/**\n * The points of', 'planTest');
    const snippets = {
        web: panel.testCode([]),
        api: api.apiTestCode([{method: 'GET', url: '/', headers: {}, body: ''}]),
        load: load.planTest({users: 2, rampUp: 0, duration: 2, think: 0, steps: []}),
    };
    PRESETS.filter((config) => snippets[config.module]).forEach((config) => {
        const path = config.constraints.editable[0];
        const code = insertSnippet(insertSnippet(config.files[path], snippets[config.module]), snippets[config.module]);
        const files = Object.fromEntries(Object.entries(config.files).filter(([name]) => name.startsWith('src/')));
        const report = run(code, files, {});
        assert.deepEqual(report.errors, [], config.preset);
        assert.ok(report.tests.filter((one) => /^recorded/.test(one.name)).length === 2, config.preset);
    });
    assert.equal(insertSnippet('', "import a from 'a';\n\ntest();\n"), "import a from 'a';\n\ntest();\n");
    assert.equal(insertSnippet("import {b} from 'x';\n", "import {b, c} from 'x';\n\nc();\n"),
        "import {c} from 'x';\nimport {b} from 'x';\n\nc();\n");
});
