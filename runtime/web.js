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
 * The simulated web application of the module web: an application in plain JavaScript (pages as functions of the state,
 * handlers of events), a page object with locators, actions and assertions that wait in virtual time.
 *
 * A plain script that runs in the realm of the framework (jest.js) before the files of the exercise. It registers the module
 * 'testlab/web' that the tests require, and the matchers for locators and pages (toBeVisible, toHaveText, toHaveURL, ...).
 * No browser, no network, no real time: the page has a clock of its own that only timers of the application and waiting move.
 *
 * Documented in docs/SEMANTICS.md, section 11.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function(root) {
    'use strict';

    var has = function(object, key) {
        return Object.prototype.hasOwnProperty.call(object, key);
    };

    var isRegExp = function(value) {
        return Object.prototype.toString.call(value) === '[object RegExp]';
    };

    var fail = function(message) {
        throw new Error(message);
    };

    var norm = function(text) {
        return String(text === undefined || text === null ? '' : text).replace(/\s+/g, ' ').trim();
    };

    var MAX_REDIRECTS = 10;
    var MAX_TIMERS = 1000;
    var STEP_LIMIT = 100000;

    // The tree of an application.

    /**
     * Build an element of a page.
     *
     * @param {string} tag
     * @param {Object} [props] attributes and handlers (onclick, oninput, onchange, onsubmit, onkeydown)
     * @returns {Object}
     */
    var h = function(tag, props) {
        var children = [];
        var add = function(child) {
            if (child === null || child === undefined || child === false || child === true) {
                return;
            }
            if (Array.isArray(child)) {
                child.forEach(add);
            } else if (typeof child === 'object' && typeof child.tag === 'string') {
                children.push(child);
            } else {
                children.push({text: String(child)});
            }
        };
        for (var i = 2; i < arguments.length; i++) {
            add(arguments[i]);
        }
        return {tag: String(tag).toLowerCase(), props: props && typeof props === 'object' ? props : {}, children: children};
    };

    var NEVER_SHOWN = ['title', 'script', 'style', 'head', 'template'];
    var BLOCK = ['address', 'article', 'aside', 'blockquote', 'div', 'dl', 'fieldset', 'form', 'h1', 'h2', 'h3', 'h4', 'h5',
        'h6', 'li', 'main', 'nav', 'ol', 'p', 'section', 'table', 'tr', 'ul', 'footer', 'header'];

    var getPath = function(object, path) {
        var parts = String(path).split('.');
        for (var i = 0; i < parts.length; i++) {
            if (object === null || object === undefined) {
                return undefined;
            }
            object = object[parts[i]];
        }
        return object;
    };

    var setPath = function(object, path, value) {
        var parts = String(path).split('.');
        for (var i = 0; i < parts.length - 1; i++) {
            if (object[parts[i]] === null || typeof object[parts[i]] !== 'object') {
                object[parts[i]] = {};
            }
            object = object[parts[i]];
        }
        object[parts[parts.length - 1]] = value;
    };

    var classesOf = function(node) {
        return norm(node.props['class'] !== undefined ? node.props['class'] : node.props.className).split(' ').filter(Boolean);
    };

    var inputType = function(node) {
        return node.tag === 'input' ? String(node.props.type || 'text').toLowerCase() : '';
    };

    var textOf = function(node) {
        if (node.text !== undefined) {
            return node.text;
        }
        return node.kids.map(textOf).join('');
    };

    // The page: state, history, clock, fields, a snapshot of the tree.

    var makePage = function(app) {
        if (!app || typeof app !== 'object' || !app.routes || typeof app.routes !== 'object') {
            fail('launch() needs the model of an application: module.exports = {routes: {...}}.');
        }
        var baseUrl = String(app.baseUrl || 'http://localhost:3000').replace(/\/+$/, '');
        var page = {_kind: 'page'};
        var state = null;
        var fields = {};
        var focus = null;
        var path = '/';
        var query = {};
        var params = {};
        var history = [];
        var storage = {};
        var timers = [];
        var timerId = 0;
        var now = 0;
        var timeout = 5000;
        var closed = false;
        var tick = 0;

        var storageApi = {
            getItem: function(key) {
                return has(storage, key) ? storage[key] : null;
            },
            setItem: function(key, value) {
                storage[key] = String(value);
            },
            removeItem: function(key) {
                delete storage[key];
            },
            clear: function() {
                storage = {};
            },
        };

        // Routes: exact paths and paths with :parameters.
        var findRoute = function(wanted) {
            var routes = app.routes;
            if (has(routes, wanted)) {
                return {route: routes[wanted], params: {}};
            }
            var keys = Object.keys(routes);
            for (var i = 0; i < keys.length; i++) {
                if (keys[i].indexOf(':') < 0) {
                    continue;
                }
                var names = [];
                var pattern = new RegExp('^' + keys[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/:([A-Za-z_]\w*)/g,
                    function(all, name) {
                        names.push(name);
                        return '([^/]+)';
                    }) + '$');
                var match = pattern.exec(wanted);
                if (match) {
                    var found = {};
                    names.forEach(function(name, index) {
                        found[name] = decodeURIComponent(match[index + 1]);
                    });
                    return {route: routes[keys[i]], params: found};
                }
            }
            return null;
        };

        var parseQuery = function(text) {
            var result = {};
            String(text || '').split('&').filter(Boolean).forEach(function(pair) {
                var at = pair.indexOf('=');
                var key = decodeURIComponent((at < 0 ? pair : pair.slice(0, at)).replace(/\+/g, ' '));
                result[key] = at < 0 ? '' : decodeURIComponent(pair.slice(at + 1).replace(/\+/g, ' '));
            });
            return result;
        };

        var search = function() {
            var keys = Object.keys(query);
            return keys.length ? '?' + keys.map(function(key) {
                return encodeURIComponent(key) + '=' + encodeURIComponent(query[key]);
            }).join('&') : '';
        };

        var local = function(url) {
            url = String(url);
            var origin = /^[a-z][a-z0-9+.-]*:\/\/[^/?#]*/i.exec(url);
            if (origin) {
                if (origin[0].toLowerCase() !== baseUrl.toLowerCase()) {
                    fail('No network: ' + origin[0] + ' is not this application (it is ' + baseUrl + ').');
                }
                url = url.slice(origin[0].length) || '/';
            }
            if (url.charAt(0) !== '/') {
                fail('The address must start with / or with ' + baseUrl + '.');
            }
            return url.split('#')[0];
        };

        // The context of the handlers.
        var ctx = {
            storage: storageApi,
            goto: function(url) {
                navigate(local(url), false);
            },
            back: function() {
                if (history.length > 1) {
                    history.pop();
                    var last = history[history.length - 1];
                    navigate(last, true);
                }
            },
            after: function(ms, fn) {
                if (typeof fn !== 'function') {
                    fail('app.after needs a function.');
                }
                if (timers.length >= MAX_TIMERS) {
                    fail('Too many timers.');
                }
                timers.push({id: ++timerId, at: now + Math.max(0, Number(ms) || 0), fn: fn});
                return timerId;
            },
            cancel: function(id) {
                timers = timers.filter(function(timer) {
                    return timer.id !== id;
                });
            },
            now: function() {
                return now;
            },
        };
        Object.defineProperty(ctx, 'params', {get: function() {
            return params;
        }});
        Object.defineProperty(ctx, 'query', {get: function() {
            return query;
        }});
        Object.defineProperty(ctx, 'path', {get: function() {
            return path;
        }});

        var redirects = 0;
        var navigate = function(url, isBack) {
            var split = url.split('?');
            var found = findRoute(split[0]);
            path = split[0];
            query = parseQuery(split[1]);
            params = found ? found.params : {};
            focus = null;
            if (!isBack) {
                history.push(path + search());
            }
            var route = found ? found.route : null;
            if (route && typeof route === 'object' && typeof route.enter === 'function') {
                if (++redirects > MAX_REDIRECTS) {
                    redirects = 0;
                    fail('Too many redirects.');
                }
                try {
                    route.enter(state, ctx);
                } finally {
                    redirects = Math.max(0, redirects - 1);
                }
            }
        };

        var load = function(url) {
            state = typeof app.state === 'function' ? app.state() : JSON.parse(JSON.stringify(app.state || {}));
            fields = {};
            focus = null;
            timers = [];
            history = [];
            navigate(url, false);
            if (typeof app.init === 'function') {
                app.init(state, ctx);
            }
        };

        // A snapshot: the tree of the current route with parents, keys, visibility.
        var snapshot = function() {
            var found = findRoute(path);
            var view = found ? found.route : null;
            var title = '';
            var tree;
            if (view && typeof view === 'object') {
                title = typeof view.title === 'function' ? view.title(state, ctx) : view.title || '';
                view = view.view;
            }
            if (!found) {
                tree = h('main', {}, h('h1', {}, 'Not Found'), h('p', {}, 'No page ' + path));
                title = 'Not Found';
            } else if (typeof view !== 'function') {
                fail('The route ' + path + ' needs a function (state, app) that returns an element.');
            } else {
                tree = view(state, ctx);
                if (!tree || typeof tree.tag !== 'string') {
                    fail('The page ' + path + ' must return an element made with h().');
                }
                if (!title && typeof app.title === 'string') {
                    title = app.title;
                } else if (!title && typeof app.title === 'function') {
                    title = app.title(state, ctx);
                }
            }
            var all = [];
            var walk = function(source, parent, index) {
                if (source.tag === undefined) {
                    return {text: source.text, parent: parent, kids: [], hidden: parent.hidden};
                }
                var node = {tag: source.tag, props: source.props, parent: parent, kids: [], path: parent.path + '.' + index};
                var style = node.props.style;
                node.hidden = !!(parent && parent.hidden) || !!node.props.hidden || node.props.visible === false
                    || NEVER_SHOWN.indexOf(node.tag) >= 0 || (!!style && typeof style === 'object' && style.display === 'none')
                    || (typeof style === 'string' && /display\s*:\s*none/.test(style));
                // A disabled fieldset disables what it holds.
                node.disabled = !!node.props.disabled || !!parent.inheritsDisabled;
                node.inheritsDisabled = !!parent.inheritsDisabled || (node.tag === 'fieldset' && !!node.props.disabled);
                all.push(node);
                source.children.forEach(function(child, i) {
                    node.kids.push(walk(child, node, i));
                });
                return node;
            };
            var body = {tag: 'body', props: {}, parent: null, kids: [], hidden: false, disabled: false, path: 'b'};
            body.kids.push(walk(tree, body, 0));
            return {root: body, all: all, title: title, url: baseUrl + path + search()};
        };

        // The values of the fields: bound to the state, or kept by the page.
        var keyOf = function(node) {
            var p = node.props;
            return 'f:' + (p.name !== undefined ? p.name : p.id !== undefined ? p.id : p['data-testid'] !== undefined
                ? p['data-testid'] : node.path);
        };

        var optionsOf = function(node) {
            var list = [];
            var walk = function(n) {
                n.kids.forEach(function(kid) {
                    if (kid.tag === 'option') {
                        list.push(kid);
                    } else if (kid.tag === 'optgroup') {
                        walk(kid);
                    }
                });
            };
            walk(node);
            return list;
        };

        var optionValue = function(option) {
            return option.props.value !== undefined ? String(option.props.value) : norm(textOf(option));
        };

        // A field that the application draws from its state (checked or value with a handler) is controlled: the page does
        // not keep what the user did, the handler has to change the state.
        var controlled = function(node) {
            var p = node.props;
            var type = inputType(node);
            if (type === 'checkbox' || type === 'radio') {
                return p.bind === undefined && p.checked !== undefined && typeof p.onchange === 'function';
            }
            return p.bind === undefined && p.value !== undefined && (typeof p.oninput === 'function'
                || typeof p.onchange === 'function');
        };

        var valueOf = function(node) {
            var p = node.props;
            var type = inputType(node);
            if (controlled(node)) {
                return type === 'checkbox' || type === 'radio' ? !!p.checked : String(p.value);
            }
            if (type === 'checkbox') {
                if (p.bind !== undefined) {
                    return !!getPath(state, p.bind);
                }
                var key = keyOf(node);
                return has(fields, key) ? !!fields[key] : !!p.checked;
            }
            if (type === 'radio') {
                var group = p.name !== undefined ? 'r:' + p.name : keyOf(node);
                var current = p.bind !== undefined ? getPath(state, p.bind) : has(fields, group) ? fields[group] : undefined;
                if (current === undefined) {
                    return !!p.checked;
                }
                return String(current) === String(p.value);
            }
            var stored;
            if (p.bind !== undefined) {
                stored = getPath(state, p.bind);
            } else if (has(fields, keyOf(node))) {
                stored = fields[keyOf(node)];
            }
            if (node.tag === 'select') {
                var options = optionsOf(node);
                if (stored !== undefined && stored !== null) {
                    return String(stored);
                }
                var chosen = options.filter(function(option) {
                    return option.props.selected;
                })[0] || options[0];
                return chosen ? optionValue(chosen) : '';
            }
            if (stored !== undefined && stored !== null) {
                return String(stored);
            }
            return p.value === undefined ? (node.tag === 'textarea' ? norm(textOf(node)) : '') : String(p.value);
        };

        var store = function(node, value) {
            var p = node.props;
            var type = inputType(node);
            if (controlled(node)) {
                return;
            }
            if (type === 'radio') {
                if (p.bind !== undefined) {
                    setPath(state, p.bind, p.value);
                } else {
                    fields[p.name !== undefined ? 'r:' + p.name : keyOf(node)] = p.value;
                }
                return;
            }
            if (p.bind !== undefined) {
                setPath(state, p.bind, value);
            } else {
                fields[keyOf(node)] = value;
            }
        };

        // Roles and names.
        var TEXTBOX = ['text', 'email', 'password', 'search', 'tel', 'url', 'number', ''];
        var roleOf = function(node) {
            if (node.props.role) {
                return String(node.props.role).split(' ')[0];
            }
            var tag = node.tag;
            var type = inputType(node);
            if (tag === 'input') {
                if (type === 'checkbox' || type === 'radio') {
                    return type;
                }
                if (type === 'button' || type === 'submit' || type === 'reset' || type === 'image') {
                    return 'button';
                }
                if (type === 'range') {
                    return 'slider';
                }
                return TEXTBOX.indexOf(type) >= 0 ? (type === 'number' ? 'spinbutton' : type === 'search' ? 'searchbox'
                    : 'textbox') : null;
            }
            var map = {button: 'button', textarea: 'textbox', select: 'combobox', option: 'option', img: 'img', ul: 'list',
                ol: 'list', li: 'listitem', nav: 'navigation', main: 'main', form: 'form', table: 'table', tr: 'row',
                td: 'cell', th: 'columnheader', dialog: 'dialog', header: 'banner', footer: 'contentinfo', aside: 'complementary',
                p: 'paragraph', article: 'article', progress: 'progressbar', hr: 'separator'};
            if (tag === 'a') {
                return node.props.href !== undefined ? 'link' : null;
            }
            if (/^h[1-6]$/.test(tag)) {
                return 'heading';
            }
            return has(map, tag) ? map[tag] : null;
        };

        var labelOf = function(node, all) {
            var id = node.props.id;
            for (var i = 0; i < all.length; i++) {
                if (all[i].tag === 'label' && id !== undefined && String(all[i].props['for']) === String(id)) {
                    return norm(textOf(all[i]));
                }
            }
            for (var up = node.parent; up; up = up.parent) {
                if (up.tag === 'label') {
                    return norm(textOf(up));
                }
            }
            return null;
        };

        var nameOf = function(node, all) {
            var p = node.props;
            if (p['aria-label'] !== undefined) {
                return norm(p['aria-label']);
            }
            var control = ['input', 'select', 'textarea'].indexOf(node.tag) >= 0;
            if (control && ['button', 'submit', 'reset'].indexOf(inputType(node)) < 0) {
                var label = labelOf(node, all);
                if (label !== null) {
                    return label;
                }
                return norm(p.placeholder !== undefined ? p.placeholder : p.title);
            }
            if (node.tag === 'img') {
                return norm(p.alt);
            }
            if (node.tag === 'input') {
                return norm(p.value !== undefined ? p.value : inputType(node) === 'submit' ? 'Submit' : '');
            }
            return norm(textOf(node)) || norm(p.title);
        };

        // Matching of text.
        var matchText = function(actual, wanted, exact) {
            actual = norm(actual);
            if (isRegExp(wanted)) {
                wanted.lastIndex = 0;
                return wanted.test(actual);
            }
            wanted = norm(wanted);
            return exact ? actual === wanted : actual.toLowerCase().indexOf(wanted.toLowerCase()) >= 0;
        };

        // CSS selectors: tag, #id, .class, [attribute], [attribute=value] (also ^= $= *= ~=), :first-child, :last-child,
        // :nth-child(n), :has-text("..."), :checked, :disabled, :enabled, combinators " " and ">", lists with ",".
        var parseCompound = function(text, whole) {
            var rest = text;
            var compound = {tag: null, id: null, classes: [], attrs: [], pseudos: []};
            var match;
            var progress = true;
            while (rest && progress) {
                progress = false;
                if ((match = /^(\*|[a-zA-Z][\w-]*)/.exec(rest)) && compound.tag === null && !compound.classes.length) {
                    compound.tag = match[1] === '*' ? null : match[1].toLowerCase();
                } else if ((match = /^#([\w-]+)/.exec(rest))) {
                    compound.id = match[1];
                } else if ((match = /^\.([\w-]+)/.exec(rest))) {
                    compound.classes.push(match[1]);
                } else if ((match = /^\[\s*([\w:-]+)\s*(?:([~^$*|]?=)\s*("[^"]*"|'[^']*'|[^\]\s]*)\s*)?\]/.exec(rest))) {
                    var value = match[3] === undefined ? null : match[3].replace(/^["']|["']$/g, '');
                    compound.attrs.push({name: match[1], op: match[2] || null, value: value});
                } else if ((match = /^:(first-child|last-child|checked|disabled|enabled)/.exec(rest))) {
                    compound.pseudos.push({name: match[1]});
                } else if ((match = /^:nth-child\(\s*(\d+)\s*\)/.exec(rest))) {
                    compound.pseudos.push({name: 'nth-child', n: Number(match[1])});
                } else if ((match = /^:(?:has-text|text)\(\s*("[^"]*"|'[^']*')\s*\)/.exec(rest))) {
                    compound.pseudos.push({name: 'has-text', text: match[1].slice(1, -1)});
                } else {
                    fail('Selector not supported: ' + whole + ' (near "' + rest.slice(0, 12) + '"). Use a tag, #id, .class, '
                        + '[attribute=value], :first-child, :nth-child(n), :has-text("...") and the combinators space and >.');
                }
                if (match) {
                    rest = rest.slice(match[0].length);
                    progress = true;
                }
            }
            return compound;
        };

        var parseSelector = function(selector) {
            var text = String(selector);
            if (!norm(text)) {
                fail('The selector is empty.');
            }
            // Split a list on commas outside brackets, quotes and parentheses.
            var lists = [];
            var depth = 0;
            var quote = '';
            var from = 0;
            for (var i = 0; i < text.length; i++) {
                var c = text.charAt(i);
                if (quote) {
                    quote = c === quote ? '' : quote;
                } else if (c === '"' || c === "'") {
                    quote = c;
                } else if (c === '[' || c === '(') {
                    depth++;
                } else if (c === ']' || c === ')') {
                    depth--;
                } else if (c === ',' && !depth) {
                    lists.push(text.slice(from, i));
                    from = i + 1;
                }
            }
            lists.push(text.slice(from));
            return lists.map(function(item) {
                var parts = [];
                var comb = ' ';
                var buffer = '';
                var q = '';
                var d = 0;
                var flush = function() {
                    if (buffer) {
                        parts.push({comb: comb, compound: parseCompound(buffer, text)});
                        buffer = '';
                        comb = ' ';
                    }
                };
                for (var k = 0; k < item.length; k++) {
                    var ch = item.charAt(k);
                    if (q) {
                        q = ch === q ? '' : q;
                        buffer += ch;
                    } else if (ch === '"' || ch === "'") {
                        q = ch;
                        buffer += ch;
                    } else if (ch === '[' || ch === '(') {
                        d++;
                        buffer += ch;
                    } else if (ch === ']' || ch === ')') {
                        d--;
                        buffer += ch;
                    } else if (!d && ch === '>') {
                        flush();
                        comb = '>';
                    } else if (!d && /\s/.test(ch)) {
                        flush();
                    } else {
                        buffer += ch;
                    }
                }
                flush();
                if (!parts.length) {
                    fail('The selector is empty.');
                }
                return parts;
            });
        };

        var attrOf = function(node, name) {
            var p = node.props;
            var value = name === 'class' ? (p['class'] !== undefined ? p['class'] : p.className) : p[name];
            if (name === 'data-testid' && value === undefined) {
                value = p.testid;
            }
            if (typeof value === 'function' || value === undefined || value === false || value === null) {
                return null;
            }
            return value === true ? '' : String(value);
        };

        var siblingsOf = function(node) {
            return (node.parent ? node.parent.kids : []).filter(function(kid) {
                return kid.tag !== undefined;
            });
        };

        var matchCompound = function(node, c) {
            if (c.tag !== null && node.tag !== c.tag) {
                return false;
            }
            if (c.id !== null && String(node.props.id) !== c.id) {
                return false;
            }
            var classes = classesOf(node);
            if (c.classes.some(function(name) {
                return classes.indexOf(name) < 0;
            })) {
                return false;
            }
            for (var i = 0; i < c.attrs.length; i++) {
                var a = c.attrs[i];
                var actual = attrOf(node, a.name);
                if (actual === null) {
                    return false;
                }
                if (a.op === null) {
                    continue;
                }
                var ok = {'=': actual === a.value, '^=': actual.indexOf(a.value) === 0,
                    '$=': a.value !== '' && actual.slice(-a.value.length) === a.value, '*=': actual.indexOf(a.value) >= 0,
                    '~=': actual.split(' ').indexOf(a.value) >= 0, '|=': actual === a.value || actual.indexOf(a.value + '-') === 0}[a.op];
                if (!ok) {
                    return false;
                }
            }
            for (var j = 0; j < c.pseudos.length; j++) {
                var s = c.pseudos[j];
                var sibs = siblingsOf(node);
                var okp = true;
                if (s.name === 'first-child') {
                    okp = sibs[0] === node;
                } else if (s.name === 'last-child') {
                    okp = sibs[sibs.length - 1] === node;
                } else if (s.name === 'nth-child') {
                    okp = sibs[s.n - 1] === node;
                } else if (s.name === 'has-text') {
                    okp = norm(textOf(node)).toLowerCase().indexOf(norm(s.text).toLowerCase()) >= 0;
                } else if (s.name === 'checked') {
                    okp = ['checkbox', 'radio'].indexOf(inputType(node)) >= 0 && valueOf(node) === true;
                } else if (s.name === 'disabled') {
                    okp = node.disabled;
                } else if (s.name === 'enabled') {
                    okp = !node.disabled;
                }
                if (!okp) {
                    return false;
                }
            }
            return true;
        };

        var matchChain = function(node, parts, index) {
            if (!matchCompound(node, parts[index].compound)) {
                return false;
            }
            if (index === 0) {
                return true;
            }
            if (parts[index].comb === '>') {
                return !!node.parent && node.parent.tag !== 'body' && matchChain(node.parent, parts, index - 1);
            }
            for (var up = node.parent; up && up.tag !== 'body'; up = up.parent) {
                if (matchChain(up, parts, index - 1)) {
                    return true;
                }
            }
            return false;
        };

        var descendants = function(scope, snap) {
            var result = [];
            snap.all.forEach(function(node) {
                for (var up = node.parent; up; up = up.parent) {
                    if (up === scope) {
                        result.push(node);
                        return;
                    }
                }
            });
            return result;
        };

        // Locators: a list of steps over nodes, resolved when used (after every wait the page may have changed).
        var describeText = function(value) {
            return isRegExp(value) ? String(value) : JSON.stringify(String(value));
        };

        var locatorOn = function(steps, desc) {
            var loc = {_kind: 'locator', _desc: desc};
            var resolve = function() {
                var snap = snapshot();
                var nodes = [snap.root];
                steps.forEach(function(step) {
                    nodes = step(nodes, snap);
                });
                return {nodes: nodes, snap: snap};
            };
            loc._resolve = resolve;
            loc._page = page;
            var chain = function(step, text) {
                return locatorOn(steps.concat([step]), desc + text);
            };
            var scoped = function(test, text) {
                return chain(function(nodes, snap) {
                    var seen = [];
                    nodes.forEach(function(scope) {
                        descendants(scope, snap).forEach(function(node) {
                            if (seen.indexOf(node) < 0 && test(node, snap)) {
                                seen.push(node);
                            }
                        });
                    });
                    return snap.all.filter(function(node) {
                        return seen.indexOf(node) >= 0;
                    });
                }, text);
            };
            loc.locator = function(selector) {
                var alternatives = parseSelector(selector);
                return scoped(function(node) {
                    return alternatives.some(function(parts) {
                        return matchChain(node, parts, parts.length - 1);
                    });
                }, ".locator(" + describeText(selector) + ')');
            };
            loc.getByTestId = function(id) {
                return scoped(function(node) {
                    var value = attrOf(node, 'data-testid');
                    return value !== null && (isRegExp(id) ? matchText(value, id, true) : value === String(id));
                }, '.getByTestId(' + describeText(id) + ')');
            };
            loc.getByText = function(text, options) {
                var exact = !!(options && options.exact);
                var hits = function(node) {
                    return !node.hidden && node.tag !== undefined && matchText(textOf(node), text, exact);
                };
                return scoped(function(node) {
                    return hits(node) && !node.kids.some(function(kid) {
                        return kid.tag !== undefined && hits(kid);
                    });
                }, '.getByText(' + describeText(text) + ')');
            };
            loc.getByLabel = function(text, options) {
                var exact = !!(options && options.exact);
                return scoped(function(node, snap) {
                    if (['input', 'select', 'textarea'].indexOf(node.tag) < 0 || node.hidden) {
                        return false;
                    }
                    var label = node.props['aria-label'] !== undefined ? norm(node.props['aria-label']) : labelOf(node, snap.all);
                    return label !== null && matchText(label, text, exact);
                }, '.getByLabel(' + describeText(text) + ')');
            };
            loc.getByPlaceholder = function(text, options) {
                var exact = !!(options && options.exact);
                return scoped(function(node) {
                    return node.props.placeholder !== undefined && !node.hidden && matchText(node.props.placeholder, text, exact);
                }, '.getByPlaceholder(' + describeText(text) + ')');
            };
            loc.getByRole = function(role, options) {
                var o = options || {};
                var hint = o.name !== undefined ? ', {name: ' + describeText(o.name) + '}' : '';
                return scoped(function(node, snap) {
                    if (roleOf(node) !== role || (!o.includeHidden && !o.hidden && node.hidden)) {
                        return false;
                    }
                    if (o.name !== undefined && !matchText(nameOf(node, snap.all), o.name, !!o.exact)) {
                        return false;
                    }
                    if (o.checked !== undefined && (valueOf(node) === true) !== !!o.checked) {
                        return false;
                    }
                    if (o.disabled !== undefined && node.disabled !== !!o.disabled) {
                        return false;
                    }
                    if (o.level !== undefined && node.tag !== 'h' + o.level && Number(node.props['aria-level']) !== o.level) {
                        return false;
                    }
                    return true;
                }, '.getByRole(' + describeText(role) + hint + ')');
            };
            loc.first = function() {
                return chain(function(nodes) {
                    return nodes.slice(0, 1);
                }, '.first()');
            };
            loc.last = function() {
                return chain(function(nodes) {
                    return nodes.slice(-1);
                }, '.last()');
            };
            loc.nth = function(index) {
                return chain(function(nodes) {
                    var at = index < 0 ? nodes.length + index : index;
                    return at >= 0 && at < nodes.length ? [nodes[at]] : [];
                }, '.nth(' + index + ')');
            };
            loc.filter = function(options) {
                var o = options || {};
                return chain(function(nodes, snap) {
                    return nodes.filter(function(node) {
                        if (o.hasText !== undefined && !matchText(textOf(node), o.hasText, false)) {
                            return false;
                        }
                        if (o.hasNotText !== undefined && matchText(textOf(node), o.hasNotText, false)) {
                            return false;
                        }
                        if (o.has !== undefined) {
                            var inner = o.has._resolve().nodes;
                            return descendants(node, snap).some(function(d) {
                                return inner.some(function(i) {
                                    return i.path === d.path && i.tag === d.tag;
                                });
                            });
                        }
                        return true;
                    });
                }, '.filter(' + (o.hasText !== undefined ? '{hasText: ' + describeText(o.hasText) + '}' : '...') + ')');
            };
            loc.toString = function() {
                return desc;
            };
            return finishLocator(loc);
        };

        var dump = function(snap, limit) {
            var lines = [];
            var walk = function(node, depth) {
                if (lines.length > limit) {
                    return;
                }
                if (node.tag === undefined) {
                    if (norm(node.text)) {
                        lines.push(new Array(depth + 1).join('  ') + '"' + norm(node.text) + '"');
                    }
                    return;
                }
                var shown = node.tag;
                var role = roleOf(node);
                if (node.props.id !== undefined) {
                    shown += '#' + node.props.id;
                }
                if (attrOf(node, 'data-testid') !== null) {
                    shown += '[data-testid=' + attrOf(node, 'data-testid') + ']';
                }
                if (['input', 'select', 'textarea'].indexOf(node.tag) >= 0) {
                    var v = valueOf(node);
                    shown += ' value=' + JSON.stringify(v);
                }
                if (role && role !== node.tag) {
                    shown += ' (' + role + ')';
                }
                if (node.disabled) {
                    shown += ' [disabled]';
                }
                if (node.hidden) {
                    shown += ' [hidden]';
                }
                lines.push(new Array(depth + 1).join('  ') + shown);
                node.kids.forEach(function(kid) {
                    walk(kid, depth + 1);
                });
            };
            snap.root.kids.forEach(function(kid) {
                walk(kid, 1);
            });
            if (lines.length > limit) {
                lines = lines.slice(0, limit).concat(['  ...']);
            }
            return lines.join('\n');
        };

        var where = function() {
            try {
                var snap = snapshot();
                return 'Page ' + snap.url + (snap.title ? ' "' + snap.title + '"' : '') + ':\n' + dump(snap, 40);
            } catch (e) {
                return 'Page ' + path;
            }
        };

        // The clock.
        var advanceTo = function(target) {
            var count = 0;
            for (;;) {
                var due = timers.filter(function(timer) {
                    return timer.at <= target;
                }).sort(function(a, b) {
                    return a.at - b.at || a.id - b.id;
                })[0];
                if (!due) {
                    break;
                }
                if (++count > MAX_TIMERS) {
                    fail('Too many timers fired.');
                }
                timers = timers.filter(function(timer) {
                    return timer !== due;
                });
                now = Math.max(now, due.at);
                due.fn(state, ctx);
            }
            now = Math.max(now, target);
        };

        // Wait until a check passes: run the timers of the application up to the deadline, then give up.
        var waitFor = function(check, limit) {
            var deadline = now + limit;
            var steps = 0;
            for (;;) {
                var result = check();
                if (result.ok) {
                    return result;
                }
                if (++steps > STEP_LIMIT) {
                    return result;
                }
                var next = null;
                timers.forEach(function(timer) {
                    if (next === null || timer.at < next) {
                        next = timer.at;
                    }
                });
                if (next === null || next > deadline) {
                    advanceTo(deadline);
                    result = check();
                    result.timedOut = !result.ok;
                    return result;
                }
                advanceTo(Math.max(next, now));
            }
        };

        // Events.
        var emit = function(node, type, event, bubble) {
            event = event || {};
            event.type = type;
            event.target = node;
            var prevented = false;
            var stopped = false;
            event.preventDefault = function() {
                prevented = true;
            };
            event.stopPropagation = function() {
                stopped = true;
            };
            for (var at = node; at && at.tag !== 'body'; at = at.parent) {
                var handler = at.props['on' + type];
                if (typeof handler === 'function') {
                    event.currentTarget = at;
                    if (handler(state, ctx, event) === false) {
                        prevented = true;
                    }
                }
                if (stopped || !bubble) {
                    break;
                }
            }
            return !prevented;
        };

        var formValues = function(form) {
            var values = {};
            var walk = function(node) {
                node.kids.forEach(function(kid) {
                    if (kid.tag !== undefined) {
                        var name = kid.props.name;
                        var type = inputType(kid);
                        if (name !== undefined && !kid.disabled) {
                            if (type === 'checkbox') {
                                if (valueOf(kid)) {
                                    values[name] = kid.props.value !== undefined ? String(kid.props.value) : 'on';
                                }
                            } else if (type === 'radio') {
                                if (valueOf(kid)) {
                                    values[name] = String(kid.props.value);
                                }
                            } else if (['input', 'select', 'textarea'].indexOf(kid.tag) >= 0 && type !== 'submit'
                                    && type !== 'button') {
                                values[name] = valueOf(kid);
                            }
                        }
                        walk(kid);
                    }
                });
            };
            walk(form);
            return values;
        };

        var submit = function(form) {
            emit(form, 'submit', {values: formValues(form)}, false);
        };

        var click = function(node) {
            var proceed = emit(node, 'click', {}, true);
            if (!proceed) {
                return;
            }
            var type = inputType(node);
            if (type === 'checkbox') {
                var checked = !valueOf(node);
                store(node, checked);
                emit(node, 'change', {checked: checked, value: node.props.value}, false);
                return;
            }
            if (type === 'radio') {
                if (!valueOf(node)) {
                    store(node, node.props.value);
                    emit(node, 'change', {checked: true, value: node.props.value}, false);
                }
                return;
            }
            if (node.tag === 'a' && node.props.href !== undefined) {
                var href = String(node.props.href);
                if (href.charAt(0) === '/' || /^[a-z][a-z0-9+.-]*:\/\//i.test(href)) {
                    ctx.goto(href);
                }
                return;
            }
            var submitting = node.tag === 'button' ? String(node.props.type || 'submit').toLowerCase() === 'submit'
                : node.tag === 'input' && type === 'submit';
            if (submitting) {
                for (var up = node.parent; up; up = up.parent) {
                    if (up.tag === 'form') {
                        submit(up);
                        break;
                    }
                }
            }
        };

        // The locator for strict actions and the checks of actionability.
        var single = function(loc, what) {
            var found = loc._resolve();
            if (found.nodes.length > 1) {
                var tags = found.nodes.slice(0, 5).map(function(node) {
                    return '<' + node.tag + (node.props.id !== undefined ? ' id="' + node.props.id + '"' : '') + '>'
                        + (norm(textOf(node)) ? ' ' + JSON.stringify(norm(textOf(node)).slice(0, 30)) : '');
                }).join(', ');
                fail('Strict mode violation: ' + loc._desc + ' resolved to ' + found.nodes.length + ' elements: ' + tags
                    + '. Make the locator more specific, or use first(), nth() or filter().');
            }
            return found.nodes[0] || null;
        };

        var act = function(loc, what, need, run) {
            var limit = timeout;
            var last = '';
            var result = waitFor(function() {
                var node = single(loc, what);
                if (!node) {
                    last = 'element not found';
                    return {ok: false};
                }
                var problem = need(node);
                if (problem) {
                    last = 'element ' + problem;
                    return {ok: false};
                }
                return {ok: true, node: node};
            }, limit);
            if (!result.ok) {
                fail('Timeout ' + limit + 'ms exceeded while waiting to ' + what + ' ' + loc._desc + ': ' + last + '.\n\n' + where());
            }
            run(result.node);
            if (++tick > 100000) {
                fail('Too many actions.');
            }
        };

        var visibleEnabled = function(node) {
            return node.hidden ? 'is not visible' : node.disabled ? 'is not enabled' : null;
        };

        var editable = function(node) {
            var type = inputType(node);
            if (node.tag !== 'textarea' && !(node.tag === 'input' && ['checkbox', 'radio', 'button', 'submit', 'reset', 'image',
                'file', 'range', 'color'].indexOf(type) < 0)) {
                fail('Element <' + node.tag + '> is not an <input>, <textarea> or <select> that can be filled.');
            }
            return visibleEnabled(node) || (node.props.readonly || node.props.readOnly ? 'is readonly' : null);
        };

        var finishLocator = function(loc) {
            var resolved = function() {
                return loc._resolve().nodes;
            };
            var done = function(value) {
                return Promise.resolve(value);
            };
            loc.count = function() {
                return done(resolved().length);
            };
            loc.all = function() {
                var n = resolved().length;
                var list = [];
                for (var i = 0; i < n; i++) {
                    list.push(loc.nth(i));
                }
                return done(list);
            };
            var read = function(fn) {
                return function() {
                    var args = arguments;
                    var node = single(loc, 'read');
                    if (!node) {
                        fail('Element not found: ' + loc._desc);
                    }
                    return done(fn.apply(null, [node].concat(Array.prototype.slice.call(args))));
                };
            };
            loc.textContent = read(function(node) {
                return textOf(node);
            });
            loc.innerText = read(function(node) {
                return norm(textOf(node));
            });
            loc.inputValue = read(function(node) {
                return String(valueOf(node));
            });
            loc.getAttribute = read(function(node, name) {
                return attrOf(node, name);
            });
            loc.allTextContents = function() {
                return done(resolved().map(textOf));
            };
            var test = function(fn) {
                return function() {
                    var found = loc._resolve().nodes;
                    if (found.length > 1) {
                        single(loc, 'check');
                    }
                    return done(found.length === 1 && !!fn(found[0]));
                };
            };
            loc.isVisible = test(function(node) {
                return !node.hidden;
            });
            loc.isHidden = function() {
                var found = loc._resolve().nodes;
                return done(found.length === 0 || found.every(function(node) {
                    return node.hidden;
                }));
            };
            loc.isEnabled = test(function(node) {
                return !node.disabled;
            });
            loc.isDisabled = test(function(node) {
                return node.disabled;
            });
            loc.isChecked = test(function(node) {
                return valueOf(node) === true;
            });
            loc.click = function() {
                act(loc, 'click', visibleEnabled, click);
                return done();
            };
            loc.dblclick = function() {
                act(loc, 'double-click', visibleEnabled, function(node) {
                    click(node);
                    click(node);
                });
                return done();
            };
            loc.focus = function() {
                act(loc, 'focus', function(node) {
                    return node.hidden ? 'is not visible' : null;
                }, function(node) {
                    focus = node.path;
                });
                return done();
            };
            loc.fill = function(value) {
                act(loc, 'fill', editable, function(node) {
                    var text = String(value === undefined || value === null ? '' : value);
                    focus = node.path;
                    store(node, text);
                    emit(node, 'input', {value: text}, true);
                    emit(node, 'change', {value: text}, true);
                });
                return done();
            };
            loc.clear = function() {
                return loc.fill('');
            };
            var setChecked = function(wanted) {
                return function() {
                    act(loc, wanted ? 'check' : 'uncheck', function(node) {
                        var type = inputType(node);
                        if (type !== 'checkbox' && type !== 'radio') {
                            fail('Element <' + node.tag + '> is not a checkbox or a radio button.');
                        }
                        return visibleEnabled(node);
                    }, function(node) {
                        var current = valueOf(node) === true;
                        if (current === wanted) {
                            return;
                        }
                        if (!wanted && inputType(node) === 'radio') {
                            fail('A radio button cannot be unchecked: choose another one in the group.');
                        }
                        click(node);
                        var again = single(loc, 'check');
                        if (again && (valueOf(again) === true) !== wanted) {
                            fail('Clicking the element did not change its state (' + loc._desc + ').');
                        }
                    });
                    return done();
                };
            };
            loc.check = setChecked(true);
            loc.uncheck = setChecked(false);
            loc.selectOption = function(choice) {
                act(loc, 'select an option of', function(node) {
                    if (node.tag !== 'select') {
                        fail('Element <' + node.tag + '> is not a <select>.');
                    }
                    return visibleEnabled(node);
                }, function(node) {
                    var options = optionsOf(node);
                    var wanted = Array.isArray(choice) ? choice[0] : choice;
                    var pick = function(item) {
                        if (item && typeof item === 'object') {
                            return options.filter(function(option) {
                                return (item.value === undefined || optionValue(option) === String(item.value))
                                    && (item.label === undefined || norm(textOf(option)) === norm(item.label));
                            })[0];
                        }
                        return options.filter(function(option) {
                            return optionValue(option) === String(item);
                        })[0] || options.filter(function(option) {
                            return norm(textOf(option)) === norm(item);
                        })[0];
                    };
                    var option = pick(wanted);
                    if (!option) {
                        fail('No option ' + JSON.stringify(wanted) + ' in ' + loc._desc + '. Options: '
                            + options.map(function(o) {
                                return JSON.stringify(optionValue(o));
                            }).join(', ') + '.');
                    }
                    var value = optionValue(option);
                    focus = node.path;
                    store(node, value);
                    emit(node, 'input', {value: value}, true);
                    emit(node, 'change', {value: value}, true);
                });
                return done();
            };
            loc.press = function(key) {
                act(loc, 'press ' + key + ' in', visibleEnabled, function(node) {
                    focus = node.path;
                    press(node, key);
                });
                return done();
            };
            loc.waitFor = function(options) {
                var wanted = (options && options.state) || 'visible';
                var limit = options && options.timeout !== undefined ? options.timeout : timeout;
                var result = waitFor(function() {
                    var found = loc._resolve().nodes;
                    var ok = {visible: found.length > 0 && !found[0].hidden, hidden: !found.length || found.every(function(n) {
                        return n.hidden;
                    }), attached: found.length > 0, detached: found.length === 0}[wanted];
                    return {ok: !!ok};
                }, limit);
                if (!result.ok) {
                    fail('Timeout ' + limit + 'ms exceeded while waiting for ' + loc._desc + ' to be ' + wanted + '.\n\n' + where());
                }
                return done();
            };
            return loc;
        };

        var press = function(node, key) {
            var proceed = emit(node, 'keydown', {key: key}, true);
            if (!proceed) {
                return;
            }
            if (key === 'Enter') {
                if (node.tag === 'input' && ['checkbox', 'radio', 'button', 'submit'].indexOf(inputType(node)) < 0) {
                    for (var up = node.parent; up; up = up.parent) {
                        if (up.tag === 'form') {
                            submit(up);
                            return;
                        }
                    }
                } else if (node.tag === 'button' || node.tag === 'a') {
                    click(node);
                }
            } else if (key === ' ' || key === 'Space') {
                if (['checkbox', 'radio'].indexOf(inputType(node)) >= 0 || node.tag === 'button') {
                    click(node);
                }
            }
        };

        // The page object.
        var rootLocator = locatorOn([], 'page');
        page.locator = function(selector) {
            return rootLocator.locator(selector);
        };
        ['getByTestId', 'getByText', 'getByLabel', 'getByPlaceholder', 'getByRole'].forEach(function(name) {
            page[name] = function(a, b) {
                return rootLocator[name](a, b);
            };
        });
        page.goto = function(url) {
            if (closed) {
                fail('The page is closed.');
            }
            load(local(url));
            return Promise.resolve(null);
        };
        page.reload = function() {
            load(path + search());
            return Promise.resolve(null);
        };
        page.goBack = function() {
            ctx.back();
            return Promise.resolve(null);
        };
        page.url = function() {
            return baseUrl + path + search();
        };
        page.title = function() {
            return Promise.resolve(snapshot().title);
        };
        page.content = function() {
            return Promise.resolve(dump(snapshot(), 400));
        };
        var escHtml = function(text) {
            return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        };
        var VOID_TAGS = {input: 1, br: 1, hr: 1, img: 1};
        var SAFE_ATTRS = {id: 1, 'class': 1, name: 1, type: 1, placeholder: 1, 'for': 1, role: 1, title: 1, alt: 1,
            href: 1, disabled: 1, readonly: 1, checked: 1, selected: 1};
        var renderNode = function(node, limit) {
            if (!node || limit.n <= 0) {
                return '';
            }
            if (node.text !== undefined) {
                limit.n--;
                return escHtml(node.text);
            }
            if (node.visible === false || (node.props && node.props.hidden)) {
                return '';
            }
            limit.n--;
            var tag = String(node.tag || 'div').toLowerCase().replace(/[^a-z0-9-]/g, '') || 'div';
            var attrs = [];
            var p = node.props || {};
            Object.keys(p).forEach(function(k) {
                if (!SAFE_ATTRS[k] && k.indexOf('aria-') !== 0 && k !== 'data-testid') {
                    return;
                }
                var v = p[k];
                if (v === undefined || v === null || v === false || typeof v === 'function') {
                    return;
                }
                if (v === true) {
                    attrs.push(' ' + k);
                } else {
                    attrs.push(' ' + k + '="' + escHtml(v) + '"');
                }
            });
            if (tag === 'input' || tag === 'textarea' || tag === 'select') {
                var val = valueOf(node);
                if (tag === 'input' && (p.type === 'checkbox' || p.type === 'radio')) {
                    if (val && !p.checked) {
                        attrs.push(' checked');
                    }
                } else if (tag === 'input' && val !== '' && val !== undefined && val !== null) {
                    attrs.push(' value="' + escHtml(val) + '"');
                }
            }
            var open = '<' + tag + attrs.join('') + '>';
            if (VOID_TAGS[tag]) {
                return open;
            }
            var inner = tag === 'textarea' ? escHtml(valueOf(node)) : (node.kids || []).map(function(kid) {
                return renderNode(kid, limit);
            }).join('');
            return open + inner + '</' + tag + '>';
        };
        var renderHtml = function(snap) {
            return renderNode(snap.root, {n: 200});
        };
        page.snapshot = function() {
            return dump(snapshot(), 400);
        };
        page.html = function() {
            return renderHtml(snapshot());
        };
        page.waitForTimeout = function(ms) {
            advanceTo(now + Math.max(0, Number(ms) || 0));
            return Promise.resolve();
        };
        page.waitForURL = function(wanted, options) {
            var limit = options && options.timeout !== undefined ? options.timeout : timeout;
            var result = waitFor(function() {
                return {ok: urlMatches(wanted)};
            }, limit);
            if (!result.ok) {
                fail('Timeout ' + limit + 'ms exceeded while waiting for the URL ' + describeText(wanted) + ' (it is '
                    + page.url() + ').');
            }
            return Promise.resolve();
        };
        page.setDefaultTimeout = function(ms) {
            timeout = Math.max(0, Number(ms) || 0);
        };
        page.close = function() {
            closed = true;
            return Promise.resolve();
        };
        page.now = function() {
            return now;
        };
        page.keyboard = {
            press: function(key) {
                var node = focus ? snapshot().all.filter(function(n) {
                    return n.path === focus;
                })[0] : null;
                if (!node) {
                    fail('Nothing has the focus: click or focus an element first.');
                }
                press(node, String(key));
                return Promise.resolve();
            },
            type: function(text) {
                var node = focus ? snapshot().all.filter(function(n) {
                    return n.path === focus;
                })[0] : null;
                if (!node || (node.tag !== 'input' && node.tag !== 'textarea')) {
                    fail('Nothing that can be typed into has the focus.');
                }
                var value = String(valueOf(node)) + String(text);
                store(node, value);
                emit(node, 'input', {value: value}, true);
                return Promise.resolve();
            },
        };
        page.storage = storageApi;

        var urlMatches = function(wanted) {
            var full = page.url();
            var short = path + search();
            if (isRegExp(wanted)) {
                wanted.lastIndex = 0;
                var a = wanted.test(full);
                wanted.lastIndex = 0;
                return a || wanted.test(short);
            }
            wanted = String(wanted);
            return wanted === full || wanted === short || wanted === path;
        };

        // For the matchers.
        page._wait = waitFor;
        page._timeout = function() {
            return timeout;
        };
        page._where = where;
        page._urlMatches = urlMatches;
        page._title = function() {
            return snapshot().title;
        };
        page._read = {valueOf: valueOf, textOf: textOf, attrOf: attrOf, classesOf: classesOf, inputType: inputType};

        load(local(app.start || '/'));
        return page;
    };

    // The matchers of locators and pages. Each retries until it holds (or, with .not, until it stops holding) in virtual time.

    var wanting = function(text) {
        return describeValue(text);
    };

    var describeValue = function(value) {
        return isRegExp(value) ? String(value) : JSON.stringify(value);
    };

    var expectation = function(actual, options, what, kind, evaluate) {
        var isNot = !!(this && this.isNot);
        var page = actual && actual._kind === 'page' ? actual : actual && actual._page;
        if (!page) {
            fail(what + ' needs a locator or a page: expect(page.locator(...)).' + what + '().');
        }
        if (kind && actual._kind !== kind) {
            fail(what + ' needs a ' + kind + ', received ' + describeValue(typeof actual) + '.');
        }
        var limit = options && typeof options === 'object' && options.timeout !== undefined ? options.timeout : page._timeout();
        var last = null;
        var result = page._wait(function() {
            last = evaluate();
            return {ok: last.pass !== isNot};
        }, limit);
        var where = page._where();
        return [last.pass, last.expected, last.received + (result.ok ? '' : '\n\n' + where)];
    };

    var locatorTarget = function(actual, one) {
        var nodes = actual._resolve().nodes;
        if (one && nodes.length > 1) {
            fail('Strict mode violation: ' + actual._desc + ' resolved to ' + nodes.length + ' elements.');
        }
        return nodes;
    };

    var textOfNodes = function(nodes) {
        return nodes.map(function(node) {
            return norm(node.tag === undefined ? node.text : actualText(node));
        });
    };

    var actualText = function(node) {
        return node.kids.map(function(kid) {
            return kid.tag === undefined ? kid.text : actualText(kid);
        }).join('');
    };

    var textMatches = function(text, wanted, exact) {
        return matchText(text, wanted, exact);
    };

    var matchersTable = {
        toBeVisible: function(actual, options) {
            return expectation.call(this, actual, options, 'toBeVisible', 'locator', function() {
                var nodes = locatorTarget(actual, true);
                return {pass: nodes.length === 1 && !nodes[0].hidden, expected: actual._desc + ' to be visible',
                    received: nodes.length ? (nodes[0].hidden ? 'hidden' : 'visible') : 'not found'};
            });
        },
        toBeHidden: function(actual, options) {
            return expectation.call(this, actual, options, 'toBeHidden', 'locator', function() {
                var nodes = locatorTarget(actual, false);
                return {pass: nodes.every(function(node) {
                    return node.hidden;
                }), expected: actual._desc + ' to be hidden', received: nodes.length ? 'visible' : 'not found'};
            });
        },
        toBeEnabled: function(actual, options) {
            return expectation.call(this, actual, options, 'toBeEnabled', 'locator', function() {
                var nodes = locatorTarget(actual, true);
                return {pass: nodes.length === 1 && !nodes[0].disabled, expected: actual._desc + ' to be enabled',
                    received: nodes.length ? (nodes[0].disabled ? 'disabled' : 'enabled') : 'not found'};
            });
        },
        toBeDisabled: function(actual, options) {
            return expectation.call(this, actual, options, 'toBeDisabled', 'locator', function() {
                var nodes = locatorTarget(actual, true);
                return {pass: nodes.length === 1 && nodes[0].disabled, expected: actual._desc + ' to be disabled',
                    received: nodes.length ? (nodes[0].disabled ? 'disabled' : 'enabled') : 'not found'};
            });
        },
        toBeChecked: function(actual, options) {
            return expectation.call(this, actual, options, 'toBeChecked', 'locator', function() {
                var nodes = locatorTarget(actual, true);
                var read = actual._page._read;
                var checked = nodes.length === 1 && read.valueOf(nodes[0]) === true;
                return {pass: checked, expected: actual._desc + ' to be checked', received: nodes.length ? (checked ? 'checked' : 'unchecked')
                    : 'not found'};
            });
        },
        toHaveCount: function(actual, count, options) {
            return expectation.call(this, actual, options, 'toHaveCount', 'locator', function() {
                var n = locatorTarget(actual, false).length;
                return {pass: n === count, expected: actual._desc + ' to have count ' + count, received: String(n)};
            });
        },
        toHaveText: function(actual, wanted, options) {
            return expectation.call(this, actual, options, 'toHaveText', 'locator', function() {
                var nodes = locatorTarget(actual, false);
                var texts = textOfNodes(nodes);
                var exact = !(options && options.ignoreCase);
                var pass;
                if (Array.isArray(wanted)) {
                    pass = texts.length === wanted.length && wanted.every(function(w, i) {
                        return isRegExp(w) ? textMatches(texts[i], w, true) : norm(texts[i]) === norm(w);
                    });
                } else {
                    pass = texts.length === 1 && (isRegExp(wanted) ? textMatches(texts[0], wanted, true)
                        : exact ? norm(texts[0]) === norm(wanted) : norm(texts[0]).toLowerCase() === norm(wanted).toLowerCase());
                }
                return {pass: pass, expected: actual._desc + ' to have text ' + wanting(wanted),
                    received: nodes.length ? wanting(Array.isArray(wanted) ? texts : texts.length === 1 ? texts[0] : texts)
                        : 'not found'};
            });
        },
        toContainText: function(actual, wanted, options) {
            return expectation.call(this, actual, options, 'toContainText', 'locator', function() {
                var nodes = locatorTarget(actual, false);
                var texts = textOfNodes(nodes);
                var pass;
                if (Array.isArray(wanted)) {
                    pass = texts.length === wanted.length && wanted.every(function(w, i) {
                        return textMatches(texts[i], w, false);
                    });
                } else {
                    pass = texts.length === 1 && textMatches(texts[0], wanted, false);
                }
                return {pass: pass, expected: actual._desc + ' to contain text ' + wanting(wanted),
                    received: nodes.length ? wanting(texts.length === 1 ? texts[0] : texts) : 'not found'};
            });
        },
        toHaveValue: function(actual, wanted, options) {
            return expectation.call(this, actual, options, 'toHaveValue', 'locator', function() {
                var nodes = locatorTarget(actual, true);
                var node = nodes[0];
                var value = node ? String(actual._page._read.valueOf(node)) : null;
                var pass = node && (isRegExp(wanted) ? textMatches(value, wanted, true) : value === String(wanted));
                return {pass: !!pass, expected: actual._desc + ' to have value ' + wanting(wanted),
                    received: node ? wanting(value) : 'not found'};
            });
        },
        toHaveAttribute: function(actual, name, wanted, options) {
            return expectation.call(this, actual, options, 'toHaveAttribute', 'locator', function() {
                var nodes = locatorTarget(actual, true);
                var value = nodes[0] ? actual._page._read.attrOf(nodes[0], name) : null;
                var pass = value !== null && (wanted === undefined || (isRegExp(wanted) ? textMatches(value, wanted, true)
                    : value === String(wanted)));
                return {pass: pass, expected: actual._desc + ' to have attribute ' + describeValue(name)
                    + (wanted === undefined ? '' : ' = ' + wanting(wanted)),
                    received: nodes[0] ? (value === null ? 'no such attribute' : wanting(value)) : 'not found'};
            });
        },
        toHaveClass: function(actual, wanted, options) {
            return expectation.call(this, actual, options, 'toHaveClass', 'locator', function() {
                var nodes = locatorTarget(actual, true);
                var classes = nodes[0] ? actual._page._read.classesOf(nodes[0]) : [];
                var pass = nodes[0] && (isRegExp(wanted) ? textMatches(classes.join(' '), wanted, true)
                    : classes.join(' ') === norm(wanted));
                return {pass: !!pass, expected: actual._desc + ' to have class ' + wanting(wanted),
                    received: nodes[0] ? wanting(classes.join(' ')) : 'not found'};
            });
        },
        toHaveURL: function(actual, wanted, options) {
            return expectation.call(this, actual, options, 'toHaveURL', 'page', function() {
                return {pass: actual._urlMatches(wanted), expected: 'the page to have URL ' + wanting(wanted),
                    received: JSON.stringify(actual.url())};
            });
        },
        toHaveTitle: function(actual, wanted, options) {
            return expectation.call(this, actual, options, 'toHaveTitle', 'page', function() {
                var title = actual._title();
                return {pass: isRegExp(wanted) ? textMatches(title, wanted, true) : norm(title) === norm(wanted),
                    expected: 'the page to have title ' + wanting(wanted), received: JSON.stringify(title)};
            });
        },
    };

    var api = {launch: makePage, h: h};

    var host = root.__testlab;
    if (host && typeof host.builtin === 'function') {
        host.builtin('testlab/web', {launch: function(app) {
            return makePage(app);
        }, h: h});
        Object.keys(matchersTable).forEach(function(name) {
            host.matcher(name, function() {
                return matchersTable[name].apply(this, arguments);
            });
        });
    } else {
        api.matchers = matchersTable;
        root.testlabWeb = api;
    }
})(this);
