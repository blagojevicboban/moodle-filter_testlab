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
 * The simulated web service of the module api: a model in plain data (resources, validation, authentication, paging,
 * rate limit) answered in memory, an HTTP-like client for it, and the subset of JSON Schema used for contract tests.
 *
 * A plain script that runs in the realm of the framework (jest.js) before the files of the exercise. It registers the module
 * 'testlab/api' that the tests require, and the matcher toMatchSchema. No network, no real time: the service has a clock of
 * its own that only requests and wait() move.
 *
 * Documented in docs/SEMANTICS.md, section 10.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function(root) {
    'use strict';

    var has = function(object, key) {
        return Object.prototype.hasOwnProperty.call(object, key);
    };

    var isObject = function(value) {
        return !!value && typeof value === 'object' && !Array.isArray(value);
    };

    // A copy that shares nothing with the original (the data is JSON).
    var copy = function(value) {
        return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
    };

    var TYPES = ['string', 'integer', 'number', 'boolean', 'object', 'array', 'null'];

    var typeMatches = function(value, type) {
        switch (type) {
            case 'string':
                return typeof value === 'string';
            case 'integer':
                return typeof value === 'number' && isFinite(value) && Math.floor(value) === value;
            case 'number':
                return typeof value === 'number' && isFinite(value);
            case 'boolean':
                return typeof value === 'boolean';
            case 'object':
                return isObject(value);
            case 'array':
                return Array.isArray(value);
            case 'null':
                return value === null;
            default:
                return false;
        }
    };

    var sameValue = function(a, b) {
        return JSON.stringify(a) === JSON.stringify(b);
    };

    var look = function(path, key) {
        return path + (typeof key === 'number' ? '[' + key + ']' : '.' + key);
    };

    /**
     * Check a value against a schema: type, required, properties, additionalProperties, enum, minimum, maximum, minLength,
     * maxLength, pattern, items, minItems, maxItems. Anything else in the schema is ignored.
     *
     * @param {*} value
     * @param {object} schema
     * @param {string} [path] where the value is, '$' for the root
     * @returns {{path: string, message: string}[]} what does not fit; empty when it fits
     */
    var validateSchema = function(value, schema, path) {
        var errors = [];
        var at = path || '$';
        var fail = function(message) {
            errors.push({path: at, message: message});
        };
        if (!isObject(schema)) {
            return errors;
        }
        if (has(schema, 'type')) {
            var types = Array.isArray(schema.type) ? schema.type : [schema.type];
            if (!types.some(function(type) {
                return typeMatches(value, type);
            })) {
                fail('must be ' + types.join(' or '));
                return errors;
            }
        }
        if (has(schema, 'enum') && Array.isArray(schema.enum) && !schema.enum.some(function(item) {
            return sameValue(item, value);
        })) {
            fail('must be one of ' + JSON.stringify(schema.enum));
        }
        if (typeof value === 'number') {
            if (typeof schema.minimum === 'number' && value < schema.minimum) {
                fail('must be at least ' + schema.minimum);
            }
            if (typeof schema.maximum === 'number' && value > schema.maximum) {
                fail('must be at most ' + schema.maximum);
            }
        }
        if (typeof value === 'string') {
            var length = Array.from(value).length;
            if (typeof schema.minLength === 'number' && length < schema.minLength) {
                fail('must have at least ' + schema.minLength + ' characters');
            }
            if (typeof schema.maxLength === 'number' && length > schema.maxLength) {
                fail('must have at most ' + schema.maxLength + ' characters');
            }
            if (typeof schema.pattern === 'string' && !new RegExp(schema.pattern).test(value)) {
                fail('must match ' + schema.pattern);
            }
        }
        if (Array.isArray(value)) {
            if (typeof schema.minItems === 'number' && value.length < schema.minItems) {
                fail('must have at least ' + schema.minItems + ' items');
            }
            if (typeof schema.maxItems === 'number' && value.length > schema.maxItems) {
                fail('must have at most ' + schema.maxItems + ' items');
            }
            if (isObject(schema.items)) {
                value.forEach(function(item, i) {
                    errors = errors.concat(validateSchema(item, schema.items, look(at, i)));
                });
            }
        }
        if (isObject(value)) {
            (Array.isArray(schema.required) ? schema.required : []).forEach(function(name) {
                if (!has(value, name)) {
                    errors.push({path: look(at, name), message: 'is required'});
                }
            });
            var properties = isObject(schema.properties) ? schema.properties : {};
            Object.keys(properties).forEach(function(name) {
                if (has(value, name)) {
                    errors = errors.concat(validateSchema(value[name], properties[name], look(at, name)));
                }
            });
            if (schema.additionalProperties === false) {
                Object.keys(value).forEach(function(name) {
                    if (!has(properties, name)) {
                        errors.push({path: look(at, name), message: 'is not allowed'});
                    }
                });
            }
        }
        return errors;
    };

    // The model.

    var METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
    var MAX_LIMIT = 100;
    var MAX_BODY = 20000;

    var fail = function(message) {
        throw new Error(message);
    };

    /**
     * The model with its defaults filled in, or an Error that says what is wrong.
     *
     * @param {object} model
     * @returns {object}
     */
    var normalise = function(model) {
        if (!isObject(model) || !isObject(model.resources) || !Object.keys(model.resources).length) {
            fail('The service model needs resources.');
        }
        var result = {
            name: typeof model.name === 'string' ? model.name : 'service',
            basePath: typeof model.basePath === 'string' ? model.basePath.replace(/\/+$/, '') : '',
            latency: Number.isInteger(model.latency) && model.latency >= 0 ? model.latency : 10,
            created: Number.isInteger(model.created) ? model.created : 201,
            removed: Number.isInteger(model.removed) ? model.removed : 204,
            location: model.location !== false,
            auth: model.auth || null,
            rateLimit: model.rateLimit || null,
            environments: isObject(model.environments) ? model.environments : {},
            resources: {},
        };
        if (result.basePath && result.basePath.charAt(0) !== '/') {
            fail('basePath must start with a slash.');
        }
        if (result.auth) {
            var auth = result.auth;
            if (!isObject(auth) || ['apikey', 'bearer'].indexOf(auth.type) < 0) {
                fail('auth.type must be apikey or bearer.');
            }
            if (auth.type === 'apikey' && !(isObject(auth.keys) || Array.isArray(auth.keys))) {
                fail('An apikey service needs auth.keys.');
            }
            if (auth.type === 'bearer' && !isObject(auth.users)) {
                fail('A bearer service needs auth.users.');
            }
        }
        if (result.rateLimit && !(Number.isInteger(result.rateLimit.max) && result.rateLimit.max >= 1
                && Number.isInteger(result.rateLimit.window) && result.rateLimit.window >= 1)) {
            fail('rateLimit needs max and window as positive integers.');
        }
        Object.keys(model.resources).forEach(function(name) {
            var resource = model.resources[name];
            if (!isObject(resource) || typeof resource.path !== 'string' || !/^\/[a-z0-9_-]+$/.test(resource.path)) {
                fail('Resource ' + name + ' needs a path like /books.');
            }
            var fields = isObject(resource.fields) ? resource.fields : {};
            Object.keys(fields).forEach(function(field) {
                var type = fields[field].type;
                if (!isObject(fields[field]) || TYPES.indexOf(type) < 0) {
                    fail('Field ' + name + '.' + field + ' needs a type.');
                }
            });
            result.resources[name] = {
                path: resource.path,
                fields: fields,
                seed: Array.isArray(resource.seed) ? resource.seed : [],
                protect: Array.isArray(resource.protect) ? resource.protect : [],
                admin: Array.isArray(resource.admin) ? resource.admin : [],
                pageSize: Number.isInteger(resource.pageSize) && resource.pageSize >= 1 ? resource.pageSize : 10,
                maxLimit: Number.isInteger(resource.maxLimit) && resource.maxLimit >= 1
                    ? Math.min(resource.maxLimit, MAX_LIMIT) : MAX_LIMIT,
                methods: Array.isArray(resource.methods) ? resource.methods : METHODS,
            };
        });
        return result;
    };

    var SCHEMAS = {};

    // The schema of the body of one resource: required fields, types and limits.
    var schemaOf = function(resource, partial) {
        var properties = {};
        var required = [];
        Object.keys(resource.fields).forEach(function(name) {
            var field = resource.fields[name];
            var rule = {};
            ['type', 'enum', 'minimum', 'maximum', 'minLength', 'maxLength', 'pattern'].forEach(function(key) {
                if (has(field, key)) {
                    rule[key] = field[key];
                }
            });
            properties[name] = rule;
            if (field.required && !partial) {
                required.push(name);
            }
        });
        return {type: 'object', properties: properties, required: required, additionalProperties: false};
    };

    var hide = function(resource, record) {
        var visible = {id: record.id};
        Object.keys(record).forEach(function(key) {
            var field = resource.fields[key];
            if (key !== 'id' && !(field && field.secret)) {
                visible[key] = record[key];
            }
        });
        return visible;
    };

    var STATUS = {
        200: 'OK', 201: 'Created', 204: 'No Content', 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden',
        404: 'Not Found', 405: 'Method Not Allowed', 409: 'Conflict', 415: 'Unsupported Media Type',
        422: 'Unprocessable Entity', 429: 'Too Many Requests', 500: 'Internal Server Error',
    };

    /**
     * A running service: its state is in memory and starts from the seed of the model.
     *
     * @param {object} model
     * @returns {{handle: Function, wait: Function, reset: Function, now: Function}}
     */
    var createService = function(model) {
        var service = normalise(model);
        var state = null;
        var clock = 0;
        var tokens = null;
        var hits = null;
        var counter = 0;

        var reset = function() {
            state = {};
            Object.keys(service.resources).forEach(function(name) {
                var records = copy(service.resources[name].seed);
                var top = records.reduce(function(max, record) {
                    return Math.max(max, Number.isInteger(record.id) ? record.id : 0);
                }, 0);
                records.forEach(function(record) {
                    if (!Number.isInteger(record.id)) {
                        record.id = ++top;
                    }
                });
                state[name] = {records: records, next: top + 1};
            });
            clock = 0;
            tokens = {};
            hits = {};
            counter = 0;
        };
        reset();

        var answer = function(status, body, headers) {
            var all = Object.assign({'content-type': 'application/json'}, headers || {});
            if (status === 204) {
                delete all['content-type'];
            }
            return {status: status, headers: all, body: status === 204 ? undefined : body};
        };

        var problem = function(status, code, message, extra, headers) {
            return answer(status, {error: Object.assign({code: code, message: message}, extra || {})}, headers);
        };

        // Who sent the request: {} for nobody, {key} or {user, role}; or the answer that refuses it.
        var identify = function(headers) {
            var auth = service.auth;
            if (!auth) {
                return {who: {}};
            }
            if (auth.type === 'apikey') {
                var name = String(auth.header || 'x-api-key').toLowerCase();
                var keys = Array.isArray(auth.keys) ? auth.keys : Object.keys(auth.keys);
                var key = headers[name];
                return keys.indexOf(key) >= 0 ? {who: {key: key}} : {who: null};
            }
            var value = headers.authorization || '';
            var match = /^Bearer (\S+)$/.exec(value);
            if (!match || !has(tokens, match[1])) {
                return {who: null, expired: false};
            }
            var token = tokens[match[1]];
            if (service.auth.ttl && clock - token.issued >= service.auth.ttl) {
                return {who: null, expired: true};
            }
            return {who: {user: token.user, role: token.role}};
        };

        var login = function(request) {
            var auth = service.auth;
            var body = request.body;
            if (!isObject(body) || typeof body.username !== 'string' || typeof body.password !== 'string') {
                return problem(400, 'bad_request', 'username and password are required.');
            }
            var user = has(auth.users, body.username) ? auth.users[body.username] : null;
            var password = user && (isObject(user) ? user.password : user);
            if (!user || password !== body.password) {
                return problem(401, 'bad_credentials', 'Wrong username or password.');
            }
            counter++;
            var token = 'tok_' + (counter * 7919 + 104729).toString(36) + '_' + body.username;
            tokens[token] = {user: body.username, role: isObject(user) && user.role ? user.role : 'user', issued: clock};
            var result = {token: token};
            if (auth.ttl) {
                result.expiresIn = auth.ttl;
            }
            return answer(200, result);
        };

        var limited = function(who, request) {
            var limit = service.rateLimit;
            if (!limit) {
                return null;
            }
            var key = who.key || who.user || request.headers.authorization || 'anonymous';
            var from = Math.floor(clock / limit.window) * limit.window;
            var entry = hits[key];
            if (!entry || entry.from !== from) {
                entry = hits[key] = {from: from, count: 0};
            }
            entry.count++;
            if (entry.count > limit.max) {
                var seconds = Math.max(1, Math.ceil((from + limit.window - clock) / 1000));
                return problem(429, 'rate_limited', 'Too many requests.', null, {
                    'retry-after': String(seconds),
                    'x-ratelimit-limit': String(limit.max),
                    'x-ratelimit-remaining': '0',
                });
            }
            return {headers: {
                'x-ratelimit-limit': String(limit.max),
                'x-ratelimit-remaining': String(limit.max - entry.count),
            }};
        };

        var integer = function(text, fallback) {
            if (text === undefined) {
                return fallback;
            }
            return /^\d{1,9}$/.test(String(text)) ? parseInt(text, 10) : NaN;
        };

        var list = function(name, resource, query) {
            var page = integer(query.page, 1);
            var size = integer(query.limit, resource.pageSize);
            if (!(page >= 1) || !(size >= 1) || size > resource.maxLimit) {
                return problem(400, 'bad_query', 'page must be 1 or more and limit between 1 and ' + resource.maxLimit + '.');
            }
            var records = state[name].records.slice();
            var unknown = Object.keys(query).filter(function(key) {
                return ['page', 'limit', 'sort'].indexOf(key) < 0 && !has(resource.fields, key);
            });
            if (unknown.length) {
                return problem(400, 'bad_query', 'Unknown query parameter ' + unknown[0] + '.');
            }
            Object.keys(query).forEach(function(key) {
                if (has(resource.fields, key)) {
                    records = records.filter(function(record) {
                        return String(record[key]) === String(query[key]);
                    });
                }
            });
            if (query.sort !== undefined) {
                var down = String(query.sort).charAt(0) === '-';
                var by = String(query.sort).replace(/^-/, '');
                if (by !== 'id' && !has(resource.fields, by)) {
                    return problem(400, 'bad_query', 'Cannot sort by ' + by + '.');
                }
                records.sort(function(a, b) {
                    var x = a[by];
                    var y = b[by];
                    return (x < y ? -1 : x > y ? 1 : 0) * (down ? -1 : 1);
                });
            }
            var total = records.length;
            var pages = Math.max(1, Math.ceil(total / size));
            var items = records.slice((page - 1) * size, page * size).map(function(record) {
                return hide(resource, record);
            });
            return answer(200, {items: items, page: page, limit: size, total: total, pages: pages},
                {'x-total-count': String(total)});
        };

        var check = function(resource, body, partial) {
            if (!isObject(body)) {
                return problem(400, 'bad_request', 'The body must be a JSON object.');
            }
            var errors = validateSchema(body, schemaOf(resource, partial));
            if (has(body, 'id')) {
                errors = errors.filter(function(e) {
                    return e.path !== '$.id';
                });
                errors.push({path: '$.id', message: 'cannot be set'});
            }
            if (!errors.length) {
                return null;
            }
            var fields = {};
            errors.forEach(function(e) {
                var field = e.path.replace(/^\$\./, '');
                if (!has(fields, field)) {
                    fields[field] = e.message;
                }
            });
            return problem(422, 'validation', 'The data is not valid.', {fields: fields});
        };

        var upsert = function(name, resource, request, id) {
            var kind = request.method;
            var invalid = check(resource, request.body, kind === 'PATCH');
            if (invalid) {
                return invalid;
            }
            var store = state[name];
            if (kind === 'POST') {
                var record = Object.assign({id: store.next++}, copy(request.body));
                store.records.push(record);
                var headers = service.location ? {location: service.basePath + resource.path + '/' + record.id} : {};
                return answer(service.created, hide(resource, record), headers);
            }
            var found = store.records.filter(function(r) {
                return r.id === id;
            })[0];
            if (!found) {
                return problem(404, 'not_found', 'There is no ' + name + ' with id ' + id + '.');
            }
            if (kind === 'PUT') {
                Object.keys(found).forEach(function(key) {
                    if (key !== 'id') {
                        delete found[key];
                    }
                });
            }
            Object.assign(found, copy(request.body));
            return answer(200, hide(resource, found));
        };

        var resourceCall = function(name, resource, request, id, who) {
            var method = request.method;
            var item = id !== null;
            var allowed = item ? ['GET', 'PUT', 'PATCH', 'DELETE'] : ['GET', 'POST'];
            allowed = allowed.filter(function(m) {
                return resource.methods.indexOf(m) >= 0;
            });
            if (allowed.indexOf(method) < 0) {
                return problem(405, 'method_not_allowed', method + ' is not allowed here.', null,
                    {allow: allowed.join(', ')});
            }
            if (resource.admin.indexOf(method) >= 0 && (!who || who.role !== 'admin')) {
                return problem(403, 'forbidden', 'Only an admin can ' + method + ' here.');
            }
            if (method === 'GET') {
                if (!item) {
                    return list(name, resource, request.query);
                }
                var one = state[name].records.filter(function(r) {
                    return r.id === id;
                })[0];
                return one ? answer(200, hide(resource, one))
                    : problem(404, 'not_found', 'There is no ' + name + ' with id ' + id + '.');
            }
            if (method === 'DELETE') {
                var at = state[name].records.findIndex(function(r) {
                    return r.id === id;
                });
                if (at < 0) {
                    return problem(404, 'not_found', 'There is no ' + name + ' with id ' + id + '.');
                }
                state[name].records.splice(at, 1);
                return answer(service.removed, undefined);
            }
            return upsert(name, resource, request, id);
        };

        var route = function(path) {
            var rest = service.basePath ? (path.indexOf(service.basePath + '/') === 0 ? path.slice(service.basePath.length)
                : path === service.basePath ? '/' : null) : path;
            if (rest === null) {
                return null;
            }
            if (service.auth && service.auth.type === 'bearer' && rest === (service.auth.login || '/login')) {
                return {login: true};
            }
            var names = Object.keys(service.resources);
            for (var i = 0; i < names.length; i++) {
                var base = service.resources[names[i]].path;
                if (rest === base) {
                    return {name: names[i], id: null};
                }
                var match = new RegExp('^' + base + '/([^/]+)$').exec(rest);
                if (match) {
                    return {name: names[i], id: /^\d{1,9}$/.test(match[1]) ? parseInt(match[1], 10) : -1};
                }
            }
            return null;
        };

        /**
         * Answer one request.
         *
         * @param {{method: string, path: string, query: object, headers: object, body: *}} request headers in lower case,
         *     body as sent: decoded JSON, or a string when it is not JSON
         * @returns {{status: number, headers: object, body: *, time: number}}
         */
        var handle = function(request) {
            clock += service.latency;
            var reply = (function() {
                var target = route(request.path);
                if (!target) {
                    return problem(404, 'not_found', 'No route ' + request.path + '.');
                }
                if (request.body !== undefined && typeof request.body === 'string') {
                    return request.headers['content-type'] && /json/.test(request.headers['content-type'])
                        ? problem(400, 'bad_json', 'The body is not valid JSON.')
                        : problem(415, 'unsupported_media_type', 'Send the body as application/json.');
                }
                var who = identify(request.headers);
                var needs = !target.login && !!service.auth
                    && service.resources[target.name].protect.indexOf(request.method) >= 0;
                if (needs && !who.who) {
                    var kind = service.auth.type === 'apikey' ? 'ApiKey' : 'Bearer';
                    return problem(401, who.expired ? 'token_expired' : 'unauthorized',
                        who.expired ? 'The token has expired.' : 'Authentication is required.', null,
                        {'www-authenticate': kind});
                }
                var rate = limited(who.who || {}, request);
                if (rate && rate.status) {
                    return rate;
                }
                var reply2 = target.login ? (request.method === 'POST' ? login(request)
                    : problem(405, 'method_not_allowed', request.method + ' is not allowed here.', null, {allow: 'POST'}))
                    : resourceCall(target.name, service.resources[target.name], request, target.id, who.who);
                if (rate && rate.headers) {
                    Object.assign(reply2.headers, rate.headers);
                }
                return reply2;
            })();
            reply.time = service.latency;
            return reply;
        };

        return {
            handle: handle,
            reset: reset,
            wait: function(ms) {
                clock += Math.max(0, Math.floor(Number(ms) || 0));
            },
            now: function() {
                return clock;
            },
            model: service,
        };
    };

    // The client.

    var encode = function(value) {
        return encodeURIComponent(String(value));
    };

    var queryText = function(query) {
        return Object.keys(query).map(function(key) {
            return encode(key) + '=' + encode(query[key]);
        }).join('&');
    };

    var parseQuery = function(text) {
        var query = {};
        if (text) {
            text.split('&').forEach(function(part) {
                var pair = part.split('=');
                query[decodeURIComponent(pair[0])] = decodeURIComponent((pair[1] || '').replace(/\+/g, ' '));
            });
        }
        return query;
    };

    var interpolate = function(value, vars) {
        if (typeof value === 'string') {
            return value.replace(/\{\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*\}\}/g, function(all, name) {
                if (!has(vars, name)) {
                    fail('The variable {{' + name + '}} is not set: put it in client.vars.');
                }
                return String(vars[name]);
            });
        }
        if (Array.isArray(value)) {
            return value.map(function(item) {
                return interpolate(item, vars);
            });
        }
        if (isObject(value)) {
            var result = {};
            Object.keys(value).forEach(function(key) {
                result[key] = interpolate(value[key], vars);
            });
            return result;
        }
        return value;
    };

    var FORBIDDEN_HEADERS = ['__proto__'];

    /**
     * An HTTP-like client of a simulated service.
     *
     * @param {object} model the service model
     * @param {object} [options]
     * @param {string} [options.env] a name from model.environments: its baseUrl and variables
     * @returns {object}
     */
    var createClient = function(model, options) {
        var service = createService(model);
        var settings = options || {};
        var env = null;
        var vars = {};
        var defaults = {};
        var history = [];
        if (settings.env !== undefined) {
            if (!has(service.model.environments, settings.env)) {
                fail('There is no environment ' + JSON.stringify(settings.env) + '.');
            }
            env = service.model.environments[settings.env];
            vars = Object.assign(vars, copy(env.vars || {}));
        }
        var client = {vars: vars, history: history, service: service};

        var send = function(request) {
            if (!isObject(request)) {
                fail('request() needs an object with method and url.');
            }
            var method = String(request.method || 'GET').toUpperCase();
            if (METHODS.concat(['HEAD', 'OPTIONS']).indexOf(method) < 0) {
                fail('Unknown method ' + method + '.');
            }
            var url = interpolate(String(request.url === undefined ? '' : request.url), client.vars);
            var base = env && env.baseUrl ? String(env.baseUrl).replace(/\/+$/, '') : '';
            var origin = /^[a-z][a-z0-9+.-]*:\/\/[^/?#]*/i.exec(url);
            if (origin) {
                if (!base || origin[0].toLowerCase() !== base.toLowerCase()) {
                    fail('No network: ' + origin[0] + ' is not this service'
                        + (base ? ' (it is ' + base + ')' : '; choose an environment with a baseUrl') + '.');
                }
                url = url.slice(origin[0].length) || '/';
            }
            if (url.charAt(0) !== '/') {
                fail('The url must start with / or with the address of the environment.');
            }
            var split = url.split('#')[0].split('?');
            var query = Object.assign(parseQuery(split[1]), interpolate(request.query || {}, client.vars));
            var headers = {};
            var given = Object.assign({}, defaults, interpolate(request.headers || {}, client.vars));
            Object.keys(given).forEach(function(name) {
                if (FORBIDDEN_HEADERS.indexOf(name) < 0) {
                    headers[name.toLowerCase()] = String(given[name]);
                }
            });
            var body = request.body === undefined ? undefined : interpolate(request.body, client.vars);
            var sent = body;
            if (body !== undefined && typeof body === 'object') {
                var text = JSON.stringify(body);
                if (text.length > MAX_BODY) {
                    fail('The body is too large.');
                }
                if (!headers['content-type']) {
                    headers['content-type'] = 'application/json';
                }
                sent = JSON.parse(text);
            } else if (typeof body === 'string' && body.length > MAX_BODY) {
                fail('The body is too large.');
            } else if (typeof body === 'string' && /json/.test(headers['content-type'] || '')) {
                try {
                    sent = JSON.parse(body);
                } catch (e) {
                    sent = body;
                }
            }
            var path = url.split('?')[0].split('#')[0];
            var reply = service.handle({method: method, path: path, query: query, headers: headers, body: sent});
            var text2 = reply.body === undefined ? '' : JSON.stringify(reply.body);
            var response = {
                status: reply.status,
                statusText: STATUS[reply.status] || '',
                ok: reply.status >= 200 && reply.status < 300,
                headers: reply.headers,
                body: reply.body === undefined ? undefined : copy(reply.body),
                text: text2,
                time: reply.time,
                method: method,
                url: path + (Object.keys(query).length ? '?' + queryText(query) : ''),
                json: function() {
                    if (reply.body === undefined) {
                        fail('The response has no body to read as JSON.');
                    }
                    return copy(reply.body);
                },
            };
            history.push({method: method, url: response.url, status: response.status, time: response.time});
            return response;
        };

        client.request = function(request) {
            return Promise.resolve().then(function() {
                return send(request);
            });
        };
        METHODS.forEach(function(method) {
            var plain = method === 'GET' || method === 'DELETE';
            client[method.toLowerCase()] = function(url, second, third) {
                var extra = (plain ? second : third) || {};
                return client.request(Object.assign({}, extra, {method: method, url: url},
                    plain ? {} : {body: second}));
            };
        });
        client.setHeader = function(name, value) {
            defaults[name] = value;
            return client;
        };
        client.clearHeaders = function() {
            defaults = {};
            return client;
        };
        client.wait = function(ms) {
            service.wait(ms);
            return client;
        };
        client.reset = function() {
            service.reset();
            history.length = 0;
            return client;
        };
        client.now = function() {
            return service.now();
        };
        return client;
    };

    var api = {createClient: createClient, createService: createService, validateSchema: validateSchema};

    var host = root.__testlab;
    if (host && typeof host.builtin === 'function') {
        host.builtin('testlab/api', {createClient: createClient, validateSchema: validateSchema});
        host.matcher('toMatchSchema', function(actual, schema) {
            var errors = validateSchema(actual, schema);
            return [!errors.length, 'a value that matches the schema',
                errors.length ? errors.slice(0, 3).map(function(e) {
                    return e.path + ' ' + e.message;
                }).join('; ') : 'a value that matches'];
        });
    } else {
        root.testlabService = api;
    }
})(this);
