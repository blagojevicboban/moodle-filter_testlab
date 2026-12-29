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
import {TIT_PRESETS} from './presets_tit';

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

const TICKET = [
    'fn ticket(age) {',
    '    if (age < 7) {',
    '        return 0;',
    '    } else if (age < 19) {',
    '        return 150;',
    '    } else if (age < 65) {',
    '        return 300;',
    '    }',
    '    return 200;',
    '}',
].join('\n');

const DELIVERY = [
    'fn delivery(total, km) {',
    '    if (total >= 3000 && km <= 10) {',
    '        return 0;',
    '    }',
    '    let fee = 200;',
    '    if (km > 5) {',
    '        fee = fee + (km - 5) * 30;',
    '    }',
    '    return fee;',
    '}',
].join('\n');

const GRADE = [
    'fn grade(points, absences) {',
    '    if (absences > 20) {',
    '        return 1;',
    '    }',
    '    if (points >= 85) {',
    '        return 5;',
    '    } else if (points >= 70) {',
    '        return 4;',
    '    }',
    '    return 2;',
    '}',
].join('\n');

const LOAN = [
    'fn loan(age, income, debt) {',
    '    if (age >= 18 && (income >= 500 || debt == 0)) {',
    '        return 1;',
    '    }',
    '    return 0;',
    '}',
].join('\n');

const PRICE = [
    'fn price(total, member) {',
    '    let pay = total;',
    '    if (member == 1) {',
    '        pay = pay * 90 / 100;',
    '    }',
    '    if (pay < 3000) {',
    '        pay = pay + 300;',
    '    }',
    '    return pay;',
    '}',
].join('\n');

const SAVING = [
    'fn months(goal, saving) {',
    '    let saved = 0;',
    '    let month = 0;',
    '    while (saved < goal) {',
    '        saved = saved + saving;',
    '        month = month + 1;',
    '        if (month == 12) {',
    '            return -1;',
    '        }',
    '    }',
    '    return month;',
    '}',
].join('\n');

const CART = [
    'export const total = (items) => items.reduce((sum, item) => sum + item.price * item.count, 0);',
    '',
    '// Orders of 1000 and more get 100 off.',
    'export const discount = (sum) => (sum >= 1000 ? sum - 100 : sum);',
    '',
].join('\n');

const CART_TEST = [
    "import {total, discount} from '../src/cart';",
    '',
    "describe('cart', () => {",
    "    test('adds up the items', () => {",
    '        expect(total([{price: 5, count: 3}])).toBe(15);',
    '    });',
    '',
    '    // Write more tests: which values of the sum matter for the discount?',
    '});',
    '',
].join('\n');

const NOTIFY = [
    "import {send} from './mailer';",
    '',
    '// Sends a reminder after the delay and tells whether it was delivered.',
    'export const remind = (user, delay) => new Promise((done) => {',
    '    setTimeout(async () => {',
    "        const answer = await send(user.email, 'Reminder');",
    "        done(answer === 'ok');",
    '    }, delay);',
    '});',
    '',
].join('\n');

const MAILER = [
    '// The real one talks to a mail server, which a unit test must not do.',
    'export const send = async (address, subject) => {',
    "    throw new Error('No network in tests: mock this module (' + address + ', ' + subject + ').');",
    '};',
    '',
].join('\n');

const NOTIFY_TEST = [
    "import {remind} from '../src/notify';",
    "import {send} from '../src/mailer';",
    '',
    "jest.mock('../src/mailer');",
    '',
    "test('sends the reminder after the delay', async () => {",
    '    jest.useFakeTimers();',
    "    send.mockResolvedValue('ok');",
    "    const sent = remind({email: 'ana@example.com'}, 1000);",
    '    // Advance the virtual time and check what happens before and after.',
    '    jest.advanceTimersByTime(1000);',
    '    await expect(sent).resolves.toBe(true);',
    '});',
    '',
].join('\n');

const ORDER = [
    "import {logger} from './logger';",
    '',
    '// Places an order: a valid one is logged, an invalid one is warned about and refused.',
    'export const place = (order) => {',
    '    if (!order.items || order.items.length === 0) {',
    "        logger.warn('Empty order for ' + order.user);",
    '        return false;',
    '    }',
    '    if (order.items.length > 10) {',
    "        logger.warn('Too many items for ' + order.user);",
    '        return false;',
    '    }',
    "    logger.info('Order placed by ' + order.user);",
    '    return true;',
    '};',
    '',
].join('\n');

const LOGGER = [
    '// The real logger writes to a file, so a test watches it with a spy instead of reading the file.',
    'export const logger = {',
    '    info: (text) => text,',
    '    warn: (text) => text,',
    '};',
    '',
].join('\n');

const ORDER_TEST = [
    "import {place} from '../src/order';",
    "import {logger} from '../src/logger';",
    '',
    '// A spy keeps its calls from one test to the next unless it is restored.',
    'afterEach(() => {',
    '    jest.restoreAllMocks();',
    '});',
    '',
    "test('a valid order is logged', () => {",
    "    const info = jest.spyOn(logger, 'info');",
    "    expect(place({user: 'ana', items: ['pen']})).toBe(true);",
    '    expect(info).toHaveBeenCalledTimes(1);',
    '});',
    '',
    '// Write more tests with spies: what is logged for an empty order, for too many items, and what is not logged.',
    '',
].join('\n');

const BOOKS_SERVICE = [
    '// The service under test: a small library API. The tests talk to it with the client of testlab/api.',
    '// GET /books (page, limit, sort, filters), GET /books/:id, POST, PUT, PATCH and DELETE. Errors are {error: {code, message}}.',
    'module.exports = {',
    "    name: 'Library',",
    '    latency: 20,',
    '    created: 201,',
    '    removed: 204,',
    '    location: true,',
    '    resources: {',
    '        books: {',
    "            path: '/books',",
    '            pageSize: 5,',
    '            fields: {',
    "                title: {type: 'string', required: true, minLength: 1, maxLength: 60},",
    "                year: {type: 'integer', minimum: 1450, maximum: 2100},",
    "                genre: {type: 'string', enum: ['novel', 'poetry', 'science']},",
    '            },',
    '            seed: [',
    "                {id: 1, title: 'The Bridge on the Drina', year: 1945, genre: 'novel'},",
    "                {id: 2, title: 'Mountain Wreath', year: 1847, genre: 'poetry'},",
    "                {id: 3, title: 'Cosmos', year: 1980, genre: 'science'},",
    '            ],',
    '        },',
    '    },',
    '};',
    '',
].join('\n');

const BOOKS_TEST = [
    "import model from '../src/service';",
    "import {createClient} from 'testlab/api';",
    '',
    "describe('books', () => {",
    '    let client;',
    '',
    '    beforeEach(() => {',
    '        client = createClient(model);',
    '    });',
    '',
    "    test('lists the books', async() => {",
    "        const res = await client.get('/books');",
    '        expect(res.status).toBe(200);',
    '        expect(res.json().total).toBe(3);',
    '    });',
    '',
    '    // Write more tests: creating, wrong data, the limits of year, a book that does not exist, paging.',
    '});',
    '',
].join('\n');

// The applications under test of the module web: pages as functions of the state, handlers of events (docs/SEMANTICS.md, 11).
const LOGIN_APP = `// The application under test: a login page and a dashboard.
// A page is a function of the state; h(tag, props, ...children) makes an element; app.goto() moves to another page.
const {h} = require('testlab/web');

module.exports = {
    title: 'Portal',
    start: '/login',
    state: () => ({user: '', error: ''}),
    routes: {
        '/login': {
            title: 'Sign in',
            view: (state, app) => h('main', {},
                h('h1', {}, 'Sign in'),
                state.error ? h('p', {role: 'alert', class: 'error'}, state.error) : null,
                h('form', {
                    onsubmit: (s, a, event) => {
                        const {username, password} = event.values;
                        if (!username) {
                            s.error = 'Username is required';
                        } else if (password !== 'secret1') {
                            s.error = 'Wrong username or password';
                        } else {
                            s.error = '';
                            s.user = username;
                            a.goto('/dashboard');
                        }
                    },
                },
                h('label', {for: 'username'}, 'Username'),
                h('input', {id: 'username', name: 'username'}),
                h('label', {for: 'password'}, 'Password'),
                h('input', {id: 'password', name: 'password', type: 'password'}),
                h('button', {type: 'submit'}, 'Sign in'))),
        },
        '/dashboard': {
            title: 'Dashboard',
            enter: (state, app) => {
                if (!state.user) {
                    app.goto('/login');
                }
            },
            view: (state, app) => h('main', {},
                h('h1', {}, 'Welcome, ' + state.user),
                h('button', {
                    onclick: (s, a) => {
                        s.user = '';
                        a.goto('/login');
                    },
                }, 'Log out')),
        },
    },
};
`;

const LOGIN_TEST = `import app from '../src/app';
import {launch} from 'testlab/web';

// The page object: locators find elements, actions act on them, expect() waits for what it checks.
test('a user with the right password reaches the dashboard', async() => {
    const page = launch(app);
    await page.getByLabel('Username').fill('ana');
    await page.getByLabel('Password').fill('secret1');
    await page.getByRole('button', {name: 'Sign in'}).click();
    await expect(page).toHaveURL(/dashboard/);
    await expect(page.getByRole('heading')).toHaveText('Welcome, ana');
});
`;

const TODO_APP = `// The application under test: a list of tasks with a counter and a filter.
const {h} = require('testlab/web');

const visible = (state) => state.items.filter((item) => (
    state.filter === 'all' || (state.filter === 'done') === item.done));

module.exports = {
    title: 'Tasks',
    start: '/',
    state: () => ({items: [{id: 1, text: 'Buy milk', done: false}], next: 2, draft: '', filter: 'all'}),
    routes: {
        '/': (state, app) => h('main', {},
            h('h1', {}, 'Tasks'),
            h('form', {
                onsubmit: (s) => {
                    const text = s.draft.trim();
                    if (text) {
                        s.items.push({id: s.next++, text, done: false});
                        s.draft = '';
                    }
                },
            },
            h('label', {for: 'new'}, 'New task'),
            h('input', {id: 'new', bind: 'draft', placeholder: 'What needs doing?'}),
            h('button', {type: 'submit'}, 'Add')),
            h('label', {}, 'Show', h('select', {bind: 'filter', 'aria-label': 'Filter'},
                h('option', {value: 'all'}, 'All'),
                h('option', {value: 'active'}, 'Active'),
                h('option', {value: 'done'}, 'Done'))),
            visible(state).length === 0 ? h('p', {id: 'empty'}, 'Nothing to do') : null,
            h('ul', {}, visible(state).map((item) => h('li', {class: item.done ? 'task done' : 'task'},
                h('input', {
                    type: 'checkbox',
                    'aria-label': 'Done: ' + item.text,
                    checked: item.done,
                    onchange: (s) => {
                        item.done = !item.done;
                    },
                }),
                h('span', {}, item.text),
                h('button', {
                    'aria-label': 'Delete ' + item.text,
                    onclick: (s) => {
                        s.items = s.items.filter((other) => other.id !== item.id);
                    },
                }, 'Delete')))),
            h('p', {'data-testid': 'left'}, state.items.filter((item) => !item.done).length + ' left')),
    },
};
`;

const TODO_TEST = `import app from '../src/app';
import {launch} from 'testlab/web';

test('add a task', async() => {
    const page = launch(app);
    await page.getByLabel('New task').fill('Walk the dog');
    await page.getByRole('button', {name: 'Add'}).click();
    await expect(page.getByRole('listitem')).toHaveCount(2);
    await expect(page.getByText('Walk the dog')).toBeVisible();
});
`;

const SAVE_APP = `// The application under test: a form that saves slowly and shows a message that goes away.
const {h} = require('testlab/web');

module.exports = {
    title: 'Profile',
    start: '/',
    state: () => ({name: 'Ana', saving: false, saved: false, toast: ''}),
    routes: {
        '/': (state, app) => h('main', {},
            h('h1', {}, 'Profile'),
            h('label', {for: 'name'}, 'Display name'),
            h('input', {id: 'name', bind: 'name'}),
            h('button', {
                disabled: state.saving,
                onclick: (s, a) => {
                    s.saving = true;
                    a.after(800, (x) => {
                        x.saving = false;
                        x.toast = 'Saved ' + x.name;
                        a.after(3000, (y) => {
                            y.toast = '';
                        });
                    });
                },
            }, state.saving ? 'Saving...' : 'Save'),
            state.toast ? h('div', {role: 'status', class: 'toast'}, state.toast) : null),
    },
};
`;

const SAVE_TEST = `import app from '../src/app';
import {launch} from 'testlab/web';

test('saving shows a message', async() => {
    const page = launch(app);
    await page.getByLabel('Display name').fill('Marko');
    await page.getByRole('button', {name: 'Save'}).click();
    await expect(page.getByRole('status')).toHaveText('Saved Marko');
});
`;

const NOTES_SERVICE = [
    '// The service under test: private notes. Everyone can read, a signed in user can write, only an admin can delete.',
    "// POST /login {username, password} gives {token}; send it as the header Authorization: Bearer <token>.",
    'module.exports = {',
    "    name: 'Notes',",
    '    latency: 5,',
    '    auth: {',
    "        type: 'bearer',",
    "        login: '/login',",
    '        ttl: 60000,',
    '        users: {',
    "            ana: {password: 'ana-pass', role: 'admin'},",
    "            marko: {password: 'marko-pass', role: 'user'},",
    '        },',
    '    },',
    '    rateLimit: {max: 5, window: 1000},',
    '    resources: {',
    '        notes: {',
    "            path: '/notes',",
    "            protect: ['POST', 'PUT', 'PATCH', 'DELETE'],",
    "            admin: ['DELETE'],",
    '            fields: {',
    "                text: {type: 'string', required: true, minLength: 1, maxLength: 200},",
    '            },',
    "            seed: [{id: 1, text: 'Buy milk'}],",
    '        },',
    '    },',
    '};',
    '',
].join('\n');

const NOTES_TEST = [
    "import model from '../src/service';",
    "import {createClient} from 'testlab/api';",
    '',
    "describe('notes', () => {",
    '    let client;',
    '',
    '    beforeEach(() => {',
    '        client = createClient(model);',
    '    });',
    '',
    "    test('a note cannot be added without signing in', async() => {",
    "        const res = await client.post('/notes', {text: 'x'});",
    '        expect(res.status).toBe(401);',
    '    });',
    '',
    '    // Sign in with client.post(\'/login\', {username, password}), keep the token in client.vars.token and send',
    "    // {headers: {Authorization: 'Bearer {{token}}'}}. Test the roles, the rate limit and the expiry of the token",
    '    // (client.wait(ms) moves the clock of the service).',
    '});',
    '',
].join('\n');

const SHOP_SERVICE = [
    '// The service under test: a shop catalogue. The cost of a product is internal and must never be sent.',
    'module.exports = {',
    "    name: 'Shop',",
    '    latency: 15,',
    '    resources: {',
    '        products: {',
    "            path: '/products',",
    '            fields: {',
    "                name: {type: 'string', required: true, minLength: 1, maxLength: 40},",
    "                price: {type: 'integer', required: true, minimum: 1, maximum: 100000},",
    "                cost: {type: 'integer', secret: true},",
    '            },',
    '            seed: [',
    "                {id: 1, name: 'Keyboard', price: 2500, cost: 1800},",
    "                {id: 2, name: 'Mouse', price: 1200, cost: 700},",
    '            ],',
    '        },',
    '    },',
    '};',
    '',
].join('\n');

const SHOP_TEST = [
    "import model from '../src/service';",
    "import {createClient} from 'testlab/api';",
    '',
    'const productSchema = {',
    "    type: 'object',",
    "    required: ['id', 'name', 'price'],",
    '    properties: {',
    "        id: {type: 'integer'},",
    "        name: {type: 'string'},",
    "        price: {type: 'integer', minimum: 1},",
    '    },',
    '    additionalProperties: false,',
    '};',
    '',
    "test('a product follows the contract', async() => {",
    '    const client = createClient(model);',
    "    const res = await client.get('/products/1');",
    '    expect(res.status).toBe(200);',
    '    expect(res.json()).toMatchSchema(productSchema);',
    '});',
    '',
    '// Write more: every product of the list, the response to a new product, the error body of a wrong request.',
    '',
].join('\n');

// The servers under test of the module load: a model in plain data, run by the simulator of testlab/load
// (docs/SEMANTICS.md, 12). Times are in virtual milliseconds.
const STORE_SYSTEM = [
    '// The server under test: the front of a web shop. The tests run a plan of virtual users on it with simulate().',
    '// workers: requests handled at the same time. queue: places to wait; a request that finds the queue full is refused (503).',
    '// timeout: a user gives up after this long. cache.hitRate: the share of requests answered from the cache.',
    'module.exports = {',
    "    name: 'Shop',",
    '    workers: 4,',
    '    queue: 20,',
    '    timeout: 2000,',
    '    endpoints: {',
    "        '/home': {ms: 20, jitter: 5, cache: {hitRate: 0.8, ms: 2}},",
    "        '/product': {ms: 40, jitter: 10},",
    "        '/cart': {ms: 60, jitter: 10},",
    '    },',
    '};',
    '',
].join('\n');

const STORE_TEST = [
    "import system from '../src/system';",
    "import {simulate, capacity} from 'testlab/load';",
    '',
    "const steps = ['/home', '/product', '/cart'];",
    '',
    "describe('the shop under load', () => {",
    "    test('a few users get a quick answer', () => {",
    '        const result = simulate(system, {users: 5, duration: 20, think: 1000, steps});',
    '        expect(result.errors).toBe(0);',
    '        expect(result.p95).toBeLessThan(200);',
    '    });',
    '',
    '    // Write more tests: a crowd that the server cannot serve (what happens to the errors and to the time?),',
    '    // the slowest address, and how many users the shop serves with a 95th percentile under 500 ms (capacity()).',
    '});',
    '',
].join('\n');

const CATALOGUE_SYSTEM = [
    '// The server under test: the catalogue of a library, on top of a database with a pool of connections.',
    '// db.connections: queries run at the same time. A query without an index reads every row (rows / scanRowsPerMs);',
    '// with an index it takes indexMs. Every row returned costs time to transfer (returns / fetchRowsPerMs).',
    'module.exports = {',
    "    name: 'Catalogue',",
    '    workers: 8,',
    '    queue: 30,',
    '    timeout: 3000,',
    '    db: {connections: 2, indexMs: 2, scanRowsPerMs: 1000, fetchRowsPerMs: 2000},',
    '    endpoints: {',
    "        '/search': {ms: 5, db: {queries: 1, rows: 200000, indexed: true, returns: 20}},",
    "        '/book': {ms: 5, db: {queries: 2, rows: 200000, indexed: true, returns: 1}},",
    "        '/export': {ms: 10, db: {queries: 1, rows: 200000, indexed: true, returns: 20000}},",
    '    },',
    '};',
    '',
].join('\n');

const CATALOGUE_TEST = [
    "import system from '../src/system';",
    "import {simulate} from 'testlab/load';",
    '',
    "describe('the catalogue and its database', () => {",
    "    test('a search is quick', () => {",
    "        const result = simulate(system, {users: 2, duration: 20, think: 1000, steps: ['/search']});",
    '        expect(result.errors).toBe(0);',
    '        expect(result.p95).toBeLessThan(50);',
    '    });',
    '',
    '    // Write more tests: the export (a very large result), the pool of connections when many users search at the same',
    '    // time, and the share of the time that the database is busy (result.utilization.db).',
    '});',
    '',
].join('\n');

const TICKETS_SYSTEM = [
    '// The server under test: the sale of tickets. The event page is cached, but buying locks the seats for a moment.',
    '// lock: only one request at a time can hold a lock of the same name, so buying has a ceiling that more workers cannot lift.',
    'module.exports = {',
    "    name: 'Tickets',",
    '    workers: 16,',
    '    queue: 40,',
    '    timeout: 4000,',
    '    endpoints: {',
    "        '/event': {ms: 15, jitter: 5, cache: {hitRate: 0.9, ms: 1}},",
    "        '/buy': {ms: 10, lock: {name: 'seats', ms: 40}},",
    '    },',
    '};',
    '',
].join('\n');

const TICKETS_TEST = [
    "import system from '../src/system';",
    "import {simulate} from 'testlab/load';",
    '',
    "describe('selling tickets', () => {",
    "    test('browsing the event is quick', () => {",
    "        const result = simulate(system, {users: 30, duration: 20, think: 500, steps: ['/event']});",
    '        expect(result.errors).toBe(0);',
    '        expect(result.p95).toBeLessThan(40);',
    '    });',
    '',
    '    // Write more tests: how many purchases a second the server can make at the most (the lock), what happens to the',
    '    // time of a purchase when many users buy at once, and how much the cache helps the event page.',
    '});',
    '',
].join('\n');

const STOCK = [
    'const items = {};',
    '',
    '// A small stock: how many pieces of every article there are.',
    'export const add = (name, qty) => {',
    '    items[name] = (items[name] || 0) + qty;',
    '    return items[name];',
    '};',
    '',
    'export const remove = (name, qty) => {',
    '    if (!items[name] || items[name] < qty) {',
    "        throw new Error('Not enough ' + name);",
    '    }',
    '    items[name] -= qty;',
    '    return items[name];',
    '};',
    '',
    'export const count = (name) => {',
    '    return items[name] || 0;',
    '};',
    '',
    'export const reset = () => {',
    '    Object.keys(items).forEach((name) => {',
    '        delete items[name];',
    '    });',
    '};',
    '',
].join('\n');

// Three flaws on purpose: a test without a check, a test that needs the one before it, a check that cannot fail.
const STOCK_TEST = [
    "import {add, remove, count} from '../src/stock';",
    '',
    "test('adds pieces', () => {",
    "    add('pen', 2);",
    '});',
    '',
    "test('removes a piece', () => {",
    "    expect(remove('pen', 1)).toBeTruthy();",
    '});',
    '',
    "test('does not remove more than there is', () => {",
    '    try {',
    "        remove('pen', 9);",
    '    } catch (e) {',
    '        // fine',
    '    }',
    '});',
    '',
    '// Find the three flaws, mend the tests and add the ones that are missing.',
    '',
].join('\n');

const SCORE = [
    '// Points to a grade, and who passes.',
    'export const letter = (points) => {',
    '    if (points >= 90) {',
    "        return 'A';",
    '    }',
    '    if (points >= 75) {',
    "        return 'B';",
    '    }',
    '    if (points >= 50) {',
    "        return 'C';",
    '    }',
    "    return 'F';",
    '};',
    '',
    'export const passes = (points, absences) => {',
    "    if (letter(points) === 'F') {",
    '        return false;',
    '    }',
    '    return absences <= 20;',
    '};',
    '',
].join('\n');

const SCORE_TEST = [
    "import {letter, passes} from '../src/score';",
    '',
    "test('a top grade', () => {",
    "    expect(letter(95)).toBe('A');",
    '});',
    '',
    '// The goal: every branch covered and every mutant killed. Which tests are missing?',
    '',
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
    {
        schema: 'testlab-v1',
        module: 'design',
        preset: 'design-bva',
        meta: {seed: 3},
        program: TICKET,
        inputs: [{name: 'age', type: 'int', min: 0, max: 120}],
        task: {kind: 'bva', partitions: {age: [7, 19, 65]}, maxTests: 10, hidden: true},
    },
    {
        schema: 'testlab-v1',
        module: 'design',
        preset: 'design-find',
        meta: {seed: 9},
        program: DELIVERY,
        inputs: [{name: 'total', type: 'int', min: 0, max: 20000}, {name: 'km', type: 'int', min: 0, max: 50}],
        task: {kind: 'mutation_kill', mutants: 6, maxTests: 10, killAtLeast: 5, hidden: true},
    },
    {
        schema: 'testlab-v1',
        module: 'design',
        preset: 'design-table',
        task: {
            kind: 'table',
            conditions: ['Club member', 'Order of 5000 or more', 'Has a coupon'],
            actions: [
                {name: '10% discount', when: 'c1 or c3'},
                {name: 'Free delivery', when: 'c2'},
                {name: 'Gift', when: 'c1 and c2'},
            ],
            maxRules: 6,
        },
    },
    {
        schema: 'testlab-v1',
        module: 'design',
        preset: 'design-graph',
        task: {
            kind: 'table',
            form: 'graph',
            conditions: ['Known user name', 'Correct password', 'Locked account'],
            actions: [
                {name: 'Signed in', when: 'c1 and c2 and not c3'},
                {name: 'Wrong data message', when: 'not (c1 and c2) and not c3'},
                {name: 'Locked message', when: 'c3'},
            ],
        },
    },
    {
        schema: 'testlab-v1',
        module: 'design',
        preset: 'design-pairwise',
        task: {
            kind: 'pairwise',
            parameters: [
                {name: 'Device', values: ['computer', 'tablet', 'phone']},
                {name: 'Connection', values: ['cable', 'wireless', 'mobile']},
                {name: 'Language', values: ['Serbian', 'English']},
                {name: 'Payment', values: ['card', 'cash']},
            ],
            maxCases: 10,
        },
    },
    {
        schema: 'testlab-v1',
        module: 'coverage',
        preset: 'coverage-branches',
        program: GRADE,
        inputs: [
            {name: 'points', type: 'int', min: 0, max: 100},
            {name: 'absences', type: 'int', min: 0, max: 200},
        ],
        task: {criterion: 'branches', maxTests: 4},
    },
    {
        schema: 'testlab-v1',
        module: 'coverage',
        preset: 'coverage-conditions',
        program: LOAN,
        inputs: [
            {name: 'age', type: 'int', min: 0, max: 120},
            {name: 'income', type: 'int', min: 0, max: 10000},
            {name: 'debt', type: 'int', min: 0, max: 10000},
        ],
        task: {criterion: 'conditions', maxTests: 4},
    },
    {
        schema: 'testlab-v1',
        module: 'coverage',
        preset: 'coverage-paths',
        program: PRICE,
        inputs: [
            {name: 'total', type: 'int', min: 0, max: 100000},
            {name: 'member', type: 'int', min: 0, max: 1},
        ],
        task: {criterion: 'paths', maxTests: 4},
    },
    {
        schema: 'testlab-v1',
        module: 'coverage',
        preset: 'coverage-defuse',
        program: SAVING,
        inputs: [
            {name: 'goal', type: 'int', min: 0, max: 100000},
            {name: 'saving', type: 'int', min: 0, max: 100000},
        ],
        task: {criterion: 'defuse', maxTests: 4},
    },
    {
        schema: 'testlab-v1',
        module: 'jest',
        preset: 'jest-cart',
        meta: {seed: 5},
        files: {'src/cart.js': CART, 'tests/cart.test.js': CART_TEST},
        task: {
            mutants: [
                {file: 'src/cart.js', find: 'sum >= 1000', replace: 'sum > 1000'},
                {file: 'src/cart.js', find: 'sum - 100 : sum', replace: 'sum - 100 : 0'},
                {file: 'src/cart.js', find: 'item.price * item.count', replace: 'item.price'},
                {file: 'src/cart.js', find: 'sum >= 1000', replace: 'sum >= 100'},
            ],
            equivalent: [
                {file: 'src/cart.js', find: 'sum >= 1000 ? sum - 100 : sum', replace: 'sum < 1000 ? sum : sum - 100'},
            ],
        },
        constraints: {editable: ['tests/cart.test.js'], timeoutMs: 2000},
    },
    {
        schema: 'testlab-v1',
        module: 'jest',
        preset: 'jest-mock',
        meta: {seed: 7},
        files: {'src/notify.js': NOTIFY, 'src/mailer.js': MAILER, 'tests/notify.test.js': NOTIFY_TEST},
        task: {
            mutants: [
                {file: 'src/notify.js', find: '}, delay);', replace: '}, 0);'},
                {file: 'src/notify.js', find: "answer === 'ok'", replace: 'true'},
                {file: 'src/notify.js', find: 'send(user.email,', replace: "send('admin@example.com',"},
            ],
        },
        constraints: {editable: ['tests/notify.test.js'], timeoutMs: 2000},
    },
    {
        schema: 'testlab-v1',
        module: 'api',
        preset: 'api-books',
        meta: {seed: 2},
        files: {'src/service.js': BOOKS_SERVICE, 'tests/books.test.js': BOOKS_TEST},
        task: {
            mutants: [
                {file: 'src/service.js', find: 'minLength: 1, maxLength: 60', replace: 'minLength: 0, maxLength: 60'},
                {file: 'src/service.js', find: 'minimum: 1450', replace: 'minimum: 1451'},
                {file: 'src/service.js', find: 'created: 201', replace: 'created: 200'},
                {file: 'src/service.js', find: 'location: true', replace: 'location: false'},
                {file: 'src/service.js', find: 'removed: 204', replace: 'removed: 200'},
                {file: 'src/service.js', find: 'pageSize: 5', replace: 'pageSize: 2'},
                {file: 'src/service.js', find: "'science']", replace: "'science', 'comics']"},
            ],
            killAtLeast: 6,
        },
        constraints: {editable: ['tests/books.test.js'], timeoutMs: 3000},
    },
    {
        schema: 'testlab-v1',
        module: 'api',
        preset: 'api-auth',
        meta: {seed: 4},
        files: {'src/service.js': NOTES_SERVICE, 'tests/notes.test.js': NOTES_TEST},
        task: {
            mutants: [
                {file: 'src/service.js', find: "protect: ['POST', ", replace: 'protect: ['},
                {file: 'src/service.js', find: "admin: ['DELETE']", replace: 'admin: []'},
                {file: 'src/service.js', find: 'ttl: 60000', replace: 'ttl: 600000'},
                {file: 'src/service.js', find: 'max: 5', replace: 'max: 6'},
                {file: 'src/service.js', find: "'marko-pass'", replace: "'ana-pass'"},
            ],
            killAtLeast: 4,
        },
        constraints: {editable: ['tests/notes.test.js'], timeoutMs: 3000},
    },
    {
        schema: 'testlab-v1',
        module: 'api',
        preset: 'api-contract',
        meta: {seed: 6},
        files: {'src/service.js': SHOP_SERVICE, 'tests/shop.test.js': SHOP_TEST},
        task: {
            mutants: [
                {file: 'src/service.js', find: 'secret: true', replace: 'secret: false'},
                {file: 'src/service.js', find: 'price: 1200', replace: "price: '1200'"},
                {file: 'src/service.js', find: 'minimum: 1, maximum: 100000', replace: 'minimum: 0, maximum: 100000'},
                {file: 'src/service.js', find: 'maxLength: 40', replace: 'maxLength: 400'},
            ],
            killAtLeast: 3,
        },
        constraints: {editable: ['tests/shop.test.js'], timeoutMs: 3000},
    },
    {
        schema: 'testlab-v1',
        module: 'web',
        preset: 'web-login',
        meta: {seed: 8},
        files: {'src/app.js': LOGIN_APP, 'tests/login.test.js': LOGIN_TEST},
        task: {
            mutants: [
                {file: 'src/app.js', find: "if (!username) {", replace: 'if (false) {'},
                {file: 'src/app.js', find: "password !== 'secret1'", replace: "password === ''"},
                {file: 'src/app.js', find: "a.goto('/dashboard');", replace: "a.goto('/');"},
                {file: 'src/app.js', find: "if (!state.user) {", replace: 'if (false) {'},
                {file: 'src/app.js', find: "s.user = '';\n                        a.goto", replace: 'a.goto'},
                {file: 'src/app.js', find: "'Wrong username or password'", replace: "'Wrong password'"},
                {file: 'src/app.js', find: "{role: 'alert', class: 'error'}", replace: "{role: 'alert', hidden: true}"},
            ],
            killAtLeast: 6,
        },
        constraints: {editable: ['tests/login.test.js'], timeoutMs: 3000},
    },
    {
        schema: 'testlab-v1',
        module: 'web',
        preset: 'web-todo',
        meta: {seed: 10},
        files: {'src/app.js': TODO_APP, 'tests/todo.test.js': TODO_TEST},
        task: {
            mutants: [
                {file: 'src/app.js', find: 'if (text) {', replace: 'if (true) {'},
                {file: 'src/app.js', find: "state.items.filter((item) => !item.done).length + ' left'",
                    replace: "state.items.length + ' left'"},
                {file: 'src/app.js', find: "=== 'done') === item.done", replace: "=== 'done') !== item.done"},
                {file: 'src/app.js', find: 'other.id !== item.id', replace: 'other.id === item.id'},
                {file: 'src/app.js', find: "{id: 'empty'}", replace: "{id: 'empty', hidden: true}"},
                {file: 'src/app.js', find: "s.draft = '';", replace: ''},
                {file: 'src/app.js', find: 'item.done = !item.done;', replace: 'item.done = true;'},
            ],
            killAtLeast: 6,
        },
        constraints: {editable: ['tests/todo.test.js'], timeoutMs: 3000},
    },
    {
        schema: 'testlab-v1',
        module: 'web',
        preset: 'web-wait',
        meta: {seed: 12},
        files: {'src/app.js': SAVE_APP, 'tests/save.test.js': SAVE_TEST},
        task: {
            mutants: [
                {file: 'src/app.js', find: 'disabled: state.saving,', replace: 'disabled: false,'},
                {file: 'src/app.js', find: 'a.after(3000,', replace: 'a.after(30000,'},
                {file: 'src/app.js', find: "'Saved ' + x.name", replace: "'Saved'"},
                {file: 'src/app.js', find: "state.saving ? 'Saving...' : 'Save'", replace: "'Save'"},
                {file: 'src/app.js', find: 'a.after(800,', replace: 'a.after(8000,'},
                {file: 'src/app.js', find: "y.toast = '';", replace: ''},
            ],
            killAtLeast: 5,
        },
        constraints: {editable: ['tests/save.test.js'], timeoutMs: 3000},
    },
    {
        schema: 'testlab-v1',
        module: 'load',
        preset: 'load-shop',
        meta: {seed: 14},
        files: {'src/system.js': STORE_SYSTEM, 'tests/shop.test.js': STORE_TEST},
        task: {
            mutants: [
                {file: 'src/system.js', find: 'workers: 4,', replace: 'workers: 2,'},
                {file: 'src/system.js', find: 'queue: 20,', replace: 'queue: 500,'},
                {file: 'src/system.js', find: 'workers: 4,', replace: 'workers: 8,'},
                {file: 'src/system.js', find: "'/cart': {ms: 60,", replace: "'/cart': {ms: 200,"},
                {file: 'src/system.js', find: 'hitRate: 0.8', replace: 'hitRate: 0'},
                {file: 'src/system.js', find: "'/product': {ms: 40,", replace: "'/product': {ms: 120,"},
            ],
            killAtLeast: 5,
        },
        constraints: {editable: ['tests/shop.test.js'], timeoutMs: 8000},
    },
    {
        schema: 'testlab-v1',
        module: 'load',
        preset: 'load-db',
        meta: {seed: 16},
        files: {'src/system.js': CATALOGUE_SYSTEM, 'tests/catalogue.test.js': CATALOGUE_TEST},
        task: {
            mutants: [
                {file: 'src/system.js', find: "'/search': {ms: 5, db: {queries: 1, rows: 200000, indexed: true,",
                    replace: "'/search': {ms: 5, db: {queries: 1, rows: 200000, indexed: false,"},
                {file: 'src/system.js', find: 'connections: 2,', replace: 'connections: 1,'},
                {file: 'src/system.js', find: 'returns: 20000}', replace: 'returns: 200}'},
                {file: 'src/system.js', find: "'/book': {ms: 5, db: {queries: 2,", replace: "'/book': {ms: 5, db: {queries: 6,"},
                {file: 'src/system.js', find: 'fetchRowsPerMs: 2000', replace: 'fetchRowsPerMs: 200'},
                {file: 'src/system.js', find: 'indexMs: 2,', replace: 'indexMs: 20,'},
            ],
            killAtLeast: 5,
        },
        constraints: {editable: ['tests/catalogue.test.js'], timeoutMs: 8000},
    },
    {
        schema: 'testlab-v1',
        module: 'load',
        preset: 'load-lock',
        meta: {seed: 18},
        files: {'src/system.js': TICKETS_SYSTEM, 'tests/tickets.test.js': TICKETS_TEST},
        task: {
            mutants: [
                {file: 'src/system.js', find: "name: 'seats', ms: 40", replace: "name: 'seats', ms: 10"},
                {file: 'src/system.js', find: "name: 'seats', ms: 40", replace: "name: 'seats', ms: 120"},
                {file: 'src/system.js', find: 'hitRate: 0.9', replace: 'hitRate: 0'},
                {file: 'src/system.js', find: 'workers: 16,', replace: 'workers: 2,'},
                {file: 'src/system.js', find: 'queue: 40,', replace: 'queue: 4,'},
                {file: 'src/system.js', find: "'/buy': {ms: 10,", replace: "'/buy': {ms: 200,"},
            ],
            killAtLeast: 5,
        },
        constraints: {editable: ['tests/tickets.test.js'], timeoutMs: 8000},
    },
    {
        schema: 'testlab-v1',
        module: 'jest',
        preset: 'jest-flawed',
        meta: {seed: 20},
        files: {'src/stock.js': STOCK, 'tests/stock.test.js': STOCK_TEST},
        task: {
            mutants: [
                {file: 'src/stock.js', find: 'items[name] < qty', replace: 'items[name] <= qty'},
                {file: 'src/stock.js', find: 'items[name] -= qty;', replace: 'items[name] += qty;'},
                {file: 'src/stock.js', find: '(items[name] || 0) + qty', replace: 'qty'},
                {file: 'src/stock.js', find: '!items[name] || ', replace: ''},
                {file: 'src/stock.js', find: 'return items[name] || 0;', replace: 'return items[name];'},
            ],
            equivalent: [
                {file: 'src/stock.js', find: 'return items[name] || 0;', replace: 'return name in items ? items[name] : 0;'},
            ],
            killAtLeast: 5,
        },
        constraints: {editable: ['tests/stock.test.js'], timeoutMs: 2000},
    },
    {
        schema: 'testlab-v1',
        module: 'jest',
        preset: 'jest-goal',
        meta: {seed: 21},
        files: {'src/score.js': SCORE, 'tests/score.test.js': SCORE_TEST},
        task: {
            mutants: [
                {file: 'src/score.js', find: 'points >= 90', replace: 'points > 90'},
                {file: 'src/score.js', find: 'points >= 75', replace: 'points > 75'},
                {file: 'src/score.js', find: 'points >= 50', replace: 'points > 50'},
                {file: 'src/score.js', find: 'absences <= 20', replace: 'absences < 20'},
                {file: 'src/score.js', find: "letter(points) === 'F'", replace: "letter(points) === 'C'"},
            ],
            killAtLeast: 5,
            minBranchCoverage: 100,
        },
        constraints: {editable: ['tests/score.test.js'], timeoutMs: 2000},
    },
    {
        schema: 'testlab-v1',
        module: 'jest',
        preset: 'jest-spy',
        meta: {seed: 22},
        files: {'src/order.js': ORDER, 'src/logger.js': LOGGER, 'tests/order.test.js': ORDER_TEST},
        task: {
            mutants: [
                {file: 'src/order.js', find: 'order.items.length === 0', replace: 'order.items.length === 1'},
                {file: 'src/order.js', find: 'order.items.length > 10', replace: 'order.items.length >= 10'},
                {file: 'src/order.js', find: "logger.warn('Empty order for '", replace: "logger.info('Empty order for '"},
                {file: 'src/order.js', find: "'Too many items for ' + order.user", replace: "'Too many items'"},
                {file: 'src/order.js', find: "logger.info('Order placed by ' + order.user);", replace: ''},
            ],
            killAtLeast: 5,
        },
        constraints: {editable: ['tests/order.test.js'], timeoutMs: 2000},
    },
    {
        schema: 'testlab-v1',
        module: 'document',
        preset: 'doc-testcase',
        task: {
            kind: 'test_plan',
            fields: [
                {id: 'title', label: 'Title', type: 'text', min: 10,
                    any: [['login', 'sign in', 'log in', 'prijav', 'logov', 'пријав', 'логов']]},
                {id: 'precondition', label: 'Precondition', type: 'text', min: 10,
                    any: [['account', 'user', 'nalog', 'korisni', 'налог', 'корисни']]},
                {id: 'steps', label: 'Steps and expected results', type: 'steps', min: 3,
                    any: [['password', 'lozink', 'sifr', 'šifr', 'лозинк', 'шифр']],
                    hint: 'One step per line: action | expected result'},
                {id: 'data', label: 'Test data', type: 'text', min: 5,
                    any: [['@', 'user', 'name', 'korisni', 'ime', 'корисни', 'име']]},
            ],
        },
    },
    {
        schema: 'testlab-v1',
        module: 'document',
        preset: 'doc-bugreport',
        task: {
            kind: 'bug_report',
            fields: [
                {id: 'title', label: 'Title', type: 'text', min: 15,
                    any: [['shipping', 'delivery', 'dostav', 'isporuk', 'postarin', 'poštarin', 'достав', 'испорук']],
                    forbid: ['not working']},
                {id: 'steps', label: 'Steps to reproduce', type: 'steps', min: 3, any: [['5000']]},
                {id: 'expected', label: 'Expected result', type: 'text', min: 10,
                    any: [['free', '0', 'besplat', 'бесплат']]},
                {id: 'actual', label: 'Actual result', type: 'text', min: 10,
                    any: [['300', 'charged', 'paid', 'napla', 'напла']]},
                {id: 'type', label: 'Kind of defect', type: 'select',
                    options: ['Boundary value', 'Wrong text', 'Slow response', 'Layout'], answer: 0},
                {id: 'severity', label: 'Severity', type: 'select',
                    options: ['Blocker', 'Major', 'Minor', 'Trivial'], answer: 1},
            ],
        },
    },
    {
        schema: 'testlab-v1',
        module: 'document',
        preset: 'doc-pyramid',
        task: {
            kind: 'pyramid',
            fields: [
                {id: 'unit', label: 'Seconds of the unit tests', type: 'number', answer: 3},
                {id: 'integration', label: 'Seconds of the integration tests', type: 'number', answer: 16},
                {id: 'ui', label: 'Seconds of the interface tests', type: 'number', answer: 60},
                {id: 'total', label: 'Seconds of the whole suite', type: 'number', answer: 79},
                {id: 'level', label: 'Which level takes the most time?', type: 'select',
                    options: ['Unit', 'Integration', 'Interface'], answer: 2},
                {id: 'share', label: 'Percent of the time taken by the interface tests (rounded down)', type: 'number',
                    answer: 75},
            ],
        },
    },
    {
        schema: 'testlab-v1',
        module: 'document',
        preset: 'doc-terms',
        task: {
            kind: 'cards',
            fields: [
                {id: 'c1', label: 'A programmer mixes up < and <= while writing a function.', type: 'select',
                    options: ['Error', 'Defect', 'Failure'], answer: 0},
                {id: 'c2', label: 'The line if (age < 7) sits in the code, but the rule says that 7 years old are free.',
                    type: 'select', options: ['Error', 'Defect', 'Failure'], answer: 1},
                {id: 'c3', label: 'A tester sees that the shop charges a 7 year old for a ticket.', type: 'select',
                    options: ['Error', 'Defect', 'Failure'], answer: 2},
                {id: 'c4', label: 'A wrong condition is in the code of a function that nobody has called yet.',
                    type: 'select', options: ['Error', 'Defect', 'Failure'], answer: 1},
                {id: 'c5', label: 'The page shows a wrong total after the user presses Pay.', type: 'select',
                    options: ['Error', 'Defect', 'Failure'], answer: 2},
            ],
        },
    },
    ...TIT_PRESETS,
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
