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
 * The mini test framework of TestLab: describe, test, expect, jest.fn, spyOn, mock and fake timers over the files of an
 * exercise.
 *
 * A plain script without imports and without the DOM: the same file runs in a Worker of the browser and in a vm context
 * of Node.js on the CodeLab runner. The host defines the modules with __testlab.define() and calls __testlab.start().
 * start() locks down the built-in objects before any file of the exercise runs, so it must be called once in a realm of
 * its own.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function(global) {
    'use strict';

    var floor = Math.floor;
    var abs = Math.abs;
    var RealDate = Date;
    var EPOCH = 1767225600000; // 2026-01-01T00:00:00Z, where the virtual clock starts.
    var MAX_TEXT = 1000;
    var MAX_TESTS = 500;
    var MAX_LOGS = 100;
    var MAX_TIMERS = 10000;

    var modules = new Map();
    var builtins = Object.create(null); // Modules the framework itself offers, such as testlab/api.
    var counters = new Map(); // Coverage of the files that are measured, by path.
    var mocks = new WeakSet();
    var asymmetric = new WeakMap();

    var clock = {now: EPOCH, fake: false, timers: [], next: 1};
    var current = null; // The test that is running.
    var logs = [];

    // Values as text.

    var typeOf = function(value) {
        return Object.prototype.toString.call(value).slice(8, -1);
    };

    var cut = function(text) {
        return text.length > MAX_TEXT ? text.slice(0, MAX_TEXT) + '…' : text;
    };

    var show = function(value, depth, seen) {
        depth = depth || 0;
        seen = seen || [];
        if (typeof value === 'string') {
            return JSON.stringify(value);
        }
        if (typeof value === 'bigint') {
            return value + 'n';
        }
        if (typeof value === 'function') {
            return '[Function ' + (value.name || 'anonymous') + ']';
        }
        if (typeof value === 'number') {
            return Object.is(value, -0) ? '-0' : String(value);
        }
        if (value === null || typeof value !== 'object') {
            return String(value);
        }
        if (asymmetric.has(value)) {
            return asymmetric.get(value).text;
        }
        var type = typeOf(value);
        if (type === 'Date') {
            return isNaN(value.getTime()) ? 'Invalid Date' : value.toISOString();
        }
        if (type === 'RegExp') {
            return String(value);
        }
        if (value instanceof Error) {
            return '[' + value.name + ': ' + value.message + ']';
        }
        if (seen.indexOf(value) >= 0) {
            return '[Circular]';
        }
        if (depth > 4) {
            return '…';
        }
        var inside = seen.concat([value]);
        var item = function(v) {
            return show(v, depth + 1, inside);
        };
        if (Array.isArray(value)) {
            return '[' + value.slice(0, 50).map(item).join(', ') + (value.length > 50 ? ', …' : '') + ']';
        }
        if (type === 'Map') {
            return 'Map {' + Array.from(value).map(function(e) {
                return item(e[0]) + ' => ' + item(e[1]);
            }).join(', ') + '}';
        }
        if (type === 'Set') {
            return 'Set {' + Array.from(value).map(item).join(', ') + '}';
        }
        var proto = Object.getPrototypeOf(value);
        var name = proto && proto !== Object.prototype && proto.constructor ? proto.constructor.name + ' ' : '';
        return name + '{' + Object.keys(value).slice(0, 50).map(function(k) {
            return k + ': ' + item(value[k]);
        }).join(', ') + '}';
    };

    // Equality.

    var equals = function(actual, expected, strict, seen) {
        if (expected && typeof expected === 'object' && asymmetric.has(expected)) {
            return asymmetric.get(expected).test(actual);
        }
        if (Object.is(actual, expected)) {
            return true;
        }
        if (actual === null || expected === null || typeof actual !== 'object' || typeof expected !== 'object') {
            return false;
        }
        var type = typeOf(actual);
        if (type !== typeOf(expected)) {
            return false;
        }
        if (type === 'Date') {
            return Object.is(actual.getTime(), expected.getTime());
        }
        if (type === 'RegExp') {
            return String(actual) === String(expected);
        }
        if (type === 'Number' || type === 'String' || type === 'Boolean') {
            return Object.is(actual.valueOf(), expected.valueOf());
        }
        if (actual instanceof Error) {
            return actual.message === expected.message;
        }
        seen = seen || [];
        if (seen.some(function(p) {
            return p[0] === actual && p[1] === expected;
        })) {
            return true;
        }
        var inside = seen.concat([[actual, expected]]);
        var same = function(a, b) {
            return equals(a, b, strict, inside);
        };
        if (strict && Object.getPrototypeOf(actual) !== Object.getPrototypeOf(expected)) {
            return false;
        }
        if (Array.isArray(actual)) {
            if (actual.length !== expected.length) {
                return false;
            }
            for (var i = 0; i < actual.length; i++) {
                if (strict && (i in actual) !== (i in expected) || !same(actual[i], expected[i])) {
                    return false;
                }
            }
            return true;
        }
        if (type === 'Set' || type === 'Map') {
            if (actual.size !== expected.size) {
                return false;
            }
            var left = Array.from(actual);
            return Array.from(expected).every(function(entry) {
                return left.some(function(other) {
                    return same(other, entry);
                });
            });
        }
        var keys = function(object) {
            return Object.keys(object).filter(function(k) {
                return strict || object[k] !== undefined;
            });
        };
        var a = keys(actual);
        return a.length === keys(expected).length && a.every(function(k) {
            return Object.prototype.hasOwnProperty.call(expected, k) && same(actual[k], expected[k]);
        });
    };

    var matchesObject = function(actual, expected) {
        if (expected && typeof expected === 'object' && !asymmetric.has(expected)
                && (typeOf(expected) === 'Object' || Array.isArray(expected))) {
            if (!actual || typeof actual !== 'object') {
                return false;
            }
            if (Array.isArray(expected) && (!Array.isArray(actual) || actual.length !== expected.length)) {
                return false;
            }
            return Object.keys(expected).every(function(k) {
                return k in actual && matchesObject(actual[k], expected[k]);
            });
        }
        return equals(actual, expected, false);
    };

    var matcher = function(text, test) {
        var object = {};
        asymmetric.set(object, {text: text, test: test});
        return Object.freeze(object);
    };

    // Failures.

    var failure = function(message, expected, received) {
        var error = new Error(message);
        error.testlab = {expected: expected, received: received};
        return error;
    };

    var misuse = function(message) {
        return new Error(message);
    };

    // The virtual clock.

    var addTimer = function(fn, delay, args, interval) {
        if (typeof fn !== 'function') {
            throw misuse('A timer needs a function.');
        }
        var wait = Math.max(interval ? 1 : 0, floor(Number(delay) || 0));
        var id = clock.next++;
        clock.timers.push({id: id, time: clock.now + wait, fn: fn, args: args, interval: interval ? wait : 0});
        return id;
    };

    var removeTimer = function(id) {
        clock.timers = clock.timers.filter(function(t) {
            return t.id !== id;
        });
    };

    var nextTimer = function(limit) {
        var found = null;
        clock.timers.forEach(function(t) {
            if (t.time <= limit && (!found || t.time < found.time || (t.time === found.time && t.id < found.id))) {
                found = t;
            }
        });
        return found;
    };

    var fire = function(timer) {
        clock.now = Math.max(clock.now, timer.time);
        if (timer.interval) {
            timer.time += timer.interval;
        } else {
            removeTimer(timer.id);
        }
        timer.fn.apply(undefined, timer.args);
    };

    var advance = function(ms) {
        var end = clock.now + Math.max(0, Number(ms) || 0);
        var count = 0;
        var timer = nextTimer(end);
        while (timer) {
            if (++count > MAX_TIMERS) {
                throw misuse('Too many timers: is there an endless loop of timers?');
            }
            fire(timer);
            timer = nextTimer(end);
        }
        clock.now = end;
    };

    // Waits for a promise; virtual timers run by themselves while it is pending, unless the timers are fake.
    var settle = async function(value) {
        if (!value || typeof value.then !== 'function') {
            return value;
        }
        var state = 0;
        var result;
        value.then(function(v) {
            state = 1;
            result = v;
        }, function(e) {
            state = 2;
            result = e;
        });
        var idle = 0;
        var fired = 0;
        while (!state) {
            await null;
            if (++idle < 200) {
                continue;
            }
            var timer = clock.fake ? null : nextTimer(Infinity);
            if (timer && fired < MAX_TIMERS) {
                fired++;
                idle = 0;
                fire(timer);
            } else if (idle > 5000 || timer) {
                throw misuse('Did not finish: a promise is never settled'
                    + (clock.fake ? ' (the timers are fake: advance them).' : '.'));
            }
        }
        if (state === 2) {
            throw result;
        }
        return result;
    };

    // Mock functions.

    var createMock = function(implementation) {
        var impl = implementation;
        var once = [];
        var name = 'jest.fn()';
        var restore = null;
        var mock = function() {
            var args = Array.prototype.slice.call(arguments);
            var state = mock.mock;
            state.calls.push(args);
            state.instances.push(this);
            state.lastCall = args;
            var result = {type: 'return', value: undefined};
            state.results.push(result);
            var use = once.length ? once.shift() : impl;
            try {
                result.value = use ? use.apply(this, args) : undefined;
            } catch (e) {
                result.type = 'throw';
                result.value = e;
                throw e;
            }
            return result.value;
        };
        var reset = function() {
            mock.mock = {calls: [], results: [], instances: [], lastCall: undefined};
        };
        var value = function(v) {
            return function() {
                return v;
            };
        };
        var resolved = function(v) {
            return function() {
                return Promise.resolve(v);
            };
        };
        var rejected = function(v) {
            return function() {
                return Promise.reject(v);
            };
        };
        reset();
        mock.mockImplementation = function(fn) {
            impl = fn;
            return mock;
        };
        mock.mockImplementationOnce = function(fn) {
            once.push(fn);
            return mock;
        };
        mock.mockReturnValue = function(v) {
            return mock.mockImplementation(value(v));
        };
        mock.mockReturnValueOnce = function(v) {
            return mock.mockImplementationOnce(value(v));
        };
        mock.mockResolvedValue = function(v) {
            return mock.mockImplementation(resolved(v));
        };
        mock.mockResolvedValueOnce = function(v) {
            return mock.mockImplementationOnce(resolved(v));
        };
        mock.mockRejectedValue = function(v) {
            return mock.mockImplementation(rejected(v));
        };
        mock.mockRejectedValueOnce = function(v) {
            return mock.mockImplementationOnce(rejected(v));
        };
        mock.mockName = function(text) {
            name = String(text);
            return mock;
        };
        mock.getMockName = function() {
            return name;
        };
        mock.mockClear = function() {
            reset();
            return mock;
        };
        mock.mockReset = function() {
            reset();
            once = [];
            impl = implementation;
            return mock;
        };
        mock.mockRestore = function() {
            mock.mockReset();
            if (restore) {
                restore();
            }
        };
        mock.setRestore = function(fn) {
            restore = fn;
        };
        mocks.add(mock);
        return mock;
    };

    // The expectations.

    var thrownMatches = function(thrown, expected) {
        if (expected === undefined) {
            return true;
        }
        var message = thrown && thrown.message !== undefined ? String(thrown.message) : String(thrown);
        if (typeof expected === 'string') {
            return message.indexOf(expected) >= 0;
        }
        if (expected instanceof RegExp) {
            return expected.test(message);
        }
        if (typeof expected === 'function') {
            return thrown instanceof expected;
        }
        return !!expected && message === expected.message;
    };

    var number = function(value) {
        if (typeof value !== 'number' && typeof value !== 'bigint') {
            throw misuse('This matcher needs a number, received ' + show(value) + '.');
        }
        return value;
    };

    var calls = function(actual) {
        if (!mocks.has(actual)) {
            throw misuse('This matcher needs a mock function (jest.fn or jest.spyOn).');
        }
        return actual.mock.calls;
    };

    var property = function(object, path) {
        var parts = Array.isArray(path) ? path : String(path).split('.');
        for (var i = 0; i < parts.length; i++) {
            if (object === null || object === undefined || !(parts[i] in Object(object))) {
                return {found: false};
            }
            object = object[parts[i]];
        }
        return {found: true, value: object};
    };

    // Each matcher gives [passed, expected as text, received as text].
    var MATCHERS = {
        toBe: function(a, e) {
            return [Object.is(a, e), show(e), show(a)];
        },
        toEqual: function(a, e) {
            return [equals(a, e, false), show(e), show(a)];
        },
        toStrictEqual: function(a, e) {
            return [equals(a, e, true), show(e), show(a)];
        },
        toMatchObject: function(a, e) {
            return [matchesObject(a, e), show(e), show(a)];
        },
        toBeTruthy: function(a) {
            return [!!a, 'a truthy value', show(a)];
        },
        toBeFalsy: function(a) {
            return [!a, 'a falsy value', show(a)];
        },
        toBeNull: function(a) {
            return [a === null, 'null', show(a)];
        },
        toBeUndefined: function(a) {
            return [a === undefined, 'undefined', show(a)];
        },
        toBeDefined: function(a) {
            return [a !== undefined, 'a defined value', show(a)];
        },
        toBeNaN: function(a) {
            return [Number.isNaN(a), 'NaN', show(a)];
        },
        toBeGreaterThan: function(a, e) {
            return [number(a) > number(e), '> ' + show(e), show(a)];
        },
        toBeGreaterThanOrEqual: function(a, e) {
            return [number(a) >= number(e), '>= ' + show(e), show(a)];
        },
        toBeLessThan: function(a, e) {
            return [number(a) < number(e), '< ' + show(e), show(a)];
        },
        toBeLessThanOrEqual: function(a, e) {
            return [number(a) <= number(e), '<= ' + show(e), show(a)];
        },
        toBeCloseTo: function(a, e, digits) {
            var precision = digits === undefined ? 2 : digits;
            var close = number(a) === number(e) || abs(a - e) < Math.pow(10, -precision) / 2;
            return [close, show(e) + ' (to ' + precision + ' decimals)', show(a)];
        },
        toBeInstanceOf: function(a, e) {
            return [a instanceof e, 'an instance of ' + (e && e.name), show(a)];
        },
        toContain: function(a, e) {
            var found = typeof a === 'string' ? a.indexOf(e) >= 0 : !!a && Array.from(a).indexOf(e) >= 0;
            return [found, show(e), show(a)];
        },
        toContainEqual: function(a, e) {
            var found = !!a && Array.from(a).some(function(item) {
                return equals(item, e, false);
            });
            return [found, show(e), show(a)];
        },
        toHaveLength: function(a, e) {
            var length = a === null || a === undefined ? undefined : a.length;
            return [length === e, 'length ' + show(e), 'length ' + show(length) + ' of ' + show(a)];
        },
        toMatch: function(a, e) {
            if (typeof a !== 'string') {
                throw misuse('toMatch needs a string, received ' + show(a) + '.');
            }
            return [e instanceof RegExp ? new RegExp(e.source, e.flags.replace('g', '')).test(a) : a.indexOf(e) >= 0,
                show(e), show(a)];
        },
        toHaveProperty: function(a, path, value) {
            var found = property(a, path);
            var check = arguments.length > 2;
            var wanted = 'a property ' + show(path) + (check ? ' with ' + show(value) : '');
            return [found.found && (!check || equals(found.value, value, false)), wanted, show(a)];
        },
        toHaveBeenCalled: function(a) {
            var made = calls(a).length;
            return [made > 0, 'at least one call', made + ' calls'];
        },
        toHaveBeenCalledTimes: function(a, e) {
            var made = calls(a).length;
            return [made === e, e + ' calls', made + ' calls'];
        },
        toHaveBeenCalledWith: function(a) {
            var wanted = Array.prototype.slice.call(arguments, 1);
            var made = calls(a);
            return [made.some(function(c) {
                return equals(c, wanted, false);
            }), 'a call with ' + show(wanted), 'calls ' + show(made)];
        },
        toHaveBeenLastCalledWith: function(a) {
            var wanted = Array.prototype.slice.call(arguments, 1);
            var made = calls(a);
            var last = made[made.length - 1];
            return [!!last && equals(last, wanted, false), 'a last call with ' + show(wanted), 'calls ' + show(made)];
        },
        toHaveBeenNthCalledWith: function(a, n) {
            var wanted = Array.prototype.slice.call(arguments, 2);
            var made = calls(a);
            var call = made[n - 1];
            return [!!call && equals(call, wanted, false), 'call ' + n + ' with ' + show(wanted), 'calls ' + show(made)];
        },
    };

    var verdict = function(name, not, result) {
        if (result[0] === not) {
            var expected = (not ? 'not ' : '') + result[1];
            throw failure((not ? 'not.' : '') + name + ': expected ' + expected + ', received ' + result[2],
                cut(expected), cut(result[2]));
        }
    };

    var matchThrow = function(not, wantedError, value, rejection) {
        var thrown = value;
        var did = rejection;
        if (!rejection) {
            if (typeof value !== 'function') {
                throw misuse('toThrow needs a function: expect(() => ...).toThrow().');
            }
            try {
                value();
                did = false;
            } catch (e) {
                did = true;
                thrown = e;
            }
        }
        var wanted = wantedError === undefined ? 'an error' : 'an error like ' + show(wantedError);
        verdict('toThrow', not, [did && thrownMatches(thrown, wantedError), wanted,
            did ? 'an error ' + show(thrown) : 'no error']);
    };

    var matchersFor = function(actual, mode, not) {
        var result = {};
        var run = function(name, args, value, rejection) {
            if (name === 'toThrow') {
                return matchThrow(not, args[0], value, rejection);
            }
            return verdict(name, not, MATCHERS[name].apply({isNot: not}, [value].concat(args)));
        };
        var later = async function(name, args) {
            var value;
            var rejection = false;
            try {
                value = await settle(typeof actual === 'function' ? actual() : actual);
            } catch (e) {
                value = e;
                rejection = true;
            }
            if (rejection !== (mode === 'rejects')) {
                var wanted = 'a promise that ' + mode;
                var got = (rejection ? 'rejected with ' : 'resolved with ') + show(value);
                throw failure(mode + '.' + name + ': expected ' + wanted + ', received ' + got, wanted, cut(got));
            }
            run(name, args, value, rejection);
        };
        Object.keys(MATCHERS).concat(['toThrow']).forEach(function(name) {
            result[name] = function() {
                var args = Array.prototype.slice.call(arguments);
                if (current) {
                    current.assertions++;
                }
                if (!mode) {
                    return run(name, args, actual, false);
                }
                var promise = later(name, args);
                promise.catch(function() {
                    return undefined;
                });
                // An assertion that is not awaited still counts: the test waits for it.
                if (current) {
                    current.pending.push(promise);
                }
                return promise;
            };
        });
        return result;
    };

    var expect = function(actual) {
        var result = matchersFor(actual, null, false);
        result.not = matchersFor(actual, null, true);
        ['resolves', 'rejects'].forEach(function(mode) {
            result[mode] = matchersFor(actual, mode, false);
            result[mode].not = matchersFor(actual, mode, true);
        });
        return result;
    };
    expect.any = function(type) {
        return matcher('any ' + (type && type.name), function(v) {
            var primitive = {Number: 'number', String: 'string', Boolean: 'boolean', Function: 'function',
                BigInt: 'bigint', Symbol: 'symbol', Object: 'object'}[type && type.name];
            return primitive && typeof v === primitive || v instanceof type;
        });
    };
    expect.anything = function() {
        return matcher('anything', function(v) {
            return v !== null && v !== undefined;
        });
    };
    expect.objectContaining = function(part) {
        return matcher('object containing ' + show(part), function(v) {
            return matchesObject(v, part);
        });
    };
    expect.arrayContaining = function(part) {
        return matcher('array containing ' + show(part), function(v) {
            return Array.isArray(v) && part.every(function(wanted) {
                return v.some(function(item) {
                    return equals(item, wanted, false);
                });
            });
        });
    };
    expect.stringContaining = function(part) {
        return matcher('string containing ' + show(part), function(v) {
            return typeof v === 'string' && v.indexOf(part) >= 0;
        });
    };
    expect.assertions = function(n) {
        if (current) {
            current.expected = n;
        }
    };
    expect.hasAssertions = function() {
        if (current) {
            current.expected = -1;
        }
    };

    // Modules and the jest object.

    var join = function(from, specifier) {
        var parts = from.split('/').slice(0, -1);
        specifier.split('/').forEach(function(part) {
            if (part === '..') {
                parts.pop();
            } else if (part !== '.' && part !== '') {
                parts.push(part);
            }
        });
        return parts.join('/');
    };

    var resolve = function(from, specifier) {
        if (typeof specifier !== 'string' || !/^\.\.?\//.test(specifier)) {
            throw misuse('Cannot find module ' + show(specifier) + ': only the files of the exercise can be imported.');
        }
        var base = join(from, specifier);
        var found = [base, base + '.js', base + '/index.js'].filter(function(p) {
            return modules.has(p);
        })[0];
        // The code under test cannot require a test file.
        if (!found || (found.indexOf('tests/') === 0 && from.indexOf('tests/') !== 0)) {
            throw misuse('Cannot find module ' + show(specifier) + ' from ' + from + '.');
        }
        return found;
    };

    var automock = function(value, seen) {
        if (typeof value === 'function') {
            return createMock();
        }
        if (!value || typeof value !== 'object' || seen.indexOf(value) >= 0) {
            return value;
        }
        if (Array.isArray(value)) {
            return [];
        }
        var result = {};
        if (value.__esModule) {
            Object.defineProperty(result, '__esModule', {value: true});
        }
        Object.keys(value).forEach(function(k) {
            result[k] = automock(value[k], seen.concat([value]));
        });
        return result;
    };

    // What import and export of one module are turned into (see transform.js).
    var esmFor = function(exports) {
        var set = function(name, get) {
            var override = null;
            Object.defineProperty(exports, name, {
                enumerable: true,
                configurable: true,
                get: function() {
                    return override ? override.value : get();
                },
                // Lets jest.spyOn replace an export.
                set: function(value) {
                    override = {value: value};
                },
            });
        };
        return {
            mark: function() {
                Object.defineProperty(exports, '__esModule', {value: true});
            },
            set: set,
            star: function(from) {
                Object.keys(from).forEach(function(name) {
                    if (name !== 'default' && !Object.prototype.hasOwnProperty.call(exports, name)) {
                        set(name, function() {
                            return from[name];
                        });
                    }
                });
            },
            interop: function(value) {
                return value && value.__esModule ? value : {default: value};
            },
        };
    };

    // The modules loaded for one test file, with its mocks.
    var createRegistry = function(globals) {
        var cache = new Map();
        var factories = new Map();
        var mocked = new Map();
        var spies = [];
        var created = [];

        var mockFunction = function(implementation) {
            var mock = createMock(implementation);
            created.push(mock);
            return mock;
        };

        var each = function(method) {
            return function() {
                created.forEach(function(mock) {
                    mock[method]();
                });
            };
        };

        var spyOn = function(object, name) {
            var original = object && object[name];
            if (typeof original !== 'function') {
                throw misuse('jest.spyOn: ' + show(name) + ' is not a function of the object.');
            }
            if (mocks.has(original)) {
                return original;
            }
            var own = Object.getOwnPropertyDescriptor(object, name);
            var spy = mockFunction(function() {
                return original.apply(this, arguments);
            });
            object[name] = spy;
            spy.setRestore(function() {
                if (!own) {
                    delete object[name];
                } else {
                    object[name] = original;
                }
            });
            spies.push(spy);
            return spy;
        };

        var actual = function(path) {
            if (cache.has(path)) {
                return cache.get(path).exports;
            }
            var module = {exports: {}};
            cache.set(path, module);
            var require = function(specifier) {
                if (typeof specifier === 'string' && specifier in builtins) {
                    return builtins[specifier];
                }
                return load(resolve(path, specifier));
            };
            var args = [module, module.exports, require, esmFor(module.exports)];
            if (path.indexOf('tests/') === 0) {
                args = args.concat([globals.describe, globals.test, globals.test, expect, jestFor(path),
                    globals.beforeEach, globals.afterEach, globals.beforeAll, globals.afterAll]);
            } else if (counters.has(path)) {
                args.push(counters.get(path).counter);
            }
            try {
                modules.get(path).apply(module.exports, args);
            } catch (e) {
                cache.delete(path);
                throw e;
            }
            return module.exports;
        };

        var load = function(path) {
            if (!factories.has(path)) {
                return actual(path);
            }
            if (!mocked.has(path)) {
                var factory = factories.get(path);
                mocked.set(path, factory ? factory() : automock(actual(path), []));
            }
            return mocked.get(path);
        };

        var advanceAsync = async function(ms) {
            var end = clock.now + Math.max(0, Number(ms) || 0);
            for (var i = 0; i <= MAX_TIMERS; i++) {
                for (var tick = 0; tick < 50; tick++) {
                    await null;
                }
                var timer = nextTimer(end);
                if (!timer) {
                    break;
                }
                fire(timer);
            }
            clock.now = end;
        };

        var jestFor = function(path) {
            var jest = {
                fn: mockFunction,
                spyOn: spyOn,
                mock: function(specifier, factory) {
                    var target = resolve(path, specifier);
                    factories.set(target, factory || null);
                    mocked.delete(target);
                    return jest;
                },
                unmock: function(specifier) {
                    factories.delete(resolve(path, specifier));
                    return jest;
                },
                requireActual: function(specifier) {
                    return actual(resolve(path, specifier));
                },
                clearAllMocks: each('mockClear'),
                resetAllMocks: each('mockReset'),
                restoreAllMocks: function() {
                    spies.splice(0).forEach(function(spy) {
                        spy.mockRestore();
                    });
                },
                useFakeTimers: function() {
                    clock.fake = true;
                    return jest;
                },
                useRealTimers: function() {
                    clock.fake = false;
                    return jest;
                },
                advanceTimersByTime: advance,
                advanceTimersByTimeAsync: advanceAsync,
                runAllTimers: function() {
                    var timer = nextTimer(Infinity);
                    for (var i = 0; timer; i++) {
                        if (i >= MAX_TIMERS) {
                            throw misuse('Too many timers: is there an endless loop of timers?');
                        }
                        fire(timer);
                        timer = nextTimer(Infinity);
                    }
                },
                runOnlyPendingTimers: function() {
                    var last = clock.timers.reduce(function(max, t) {
                        return Math.max(max, t.time);
                    }, clock.now);
                    advance(last - clock.now);
                },
                clearAllTimers: function() {
                    clock.timers = [];
                },
                getTimerCount: function() {
                    return clock.timers.length;
                },
                setSystemTime: function(time) {
                    clock.now = Number(time instanceof RealDate ? time.getTime() : new RealDate(time).getTime());
                },
                now: function() {
                    return clock.now;
                },
            };
            return jest;
        };

        return {load: load};
    };

    // Collecting the tests of one file.

    var format = function(name, row, index) {
        var args = Array.isArray(row) ? row : [row];
        var used = 0;
        var text = String(name).replace(/%([sdipj#%])/g, function(all, kind) {
            if (kind === '%') {
                return '%';
            }
            if (kind === '#') {
                return String(index);
            }
            if (used >= args.length) {
                return all;
            }
            var value = args[used++];
            if (kind === 's' && typeof value === 'string') {
                return value;
            }
            return kind === 'd' || kind === 'i' ? String(Number(value)) : show(value);
        });
        if (row && typeof row === 'object' && !Array.isArray(row)) {
            text = text.replace(/\$([A-Za-z_]\w*)/g, function(all, key) {
                if (!(key in row)) {
                    return all;
                }
                return typeof row[key] === 'string' ? row[key] : show(row[key]);
            });
        }
        return text;
    };

    var createSuite = function(name, mode) {
        return {name: name, mode: mode, items: [], beforeAll: [], afterAll: [], beforeEach: [], afterEach: []};
    };

    var createCollector = function() {
        var root = createSuite('', null);
        var open = root;
        var flags = {only: false, skip: false};

        var mark = function(mode) {
            if (mode) {
                flags[mode] = true;
            }
        };
        var addTest = function(mode) {
            return function(name, body) {
                if (current) {
                    throw misuse('A test cannot be declared inside a test.');
                }
                mark(mode);
                if (typeof body !== 'function') {
                    throw misuse('The test ' + show(String(name)) + ' has no function.');
                }
                open.items.push({test: true, name: String(name), body: body, mode: mode});
            };
        };
        var addSuite = function(mode) {
            return function(name, body) {
                mark(mode);
                var suite = createSuite(String(name), mode);
                var parent = open;
                parent.items.push(suite);
                open = suite;
                try {
                    var returned = body();
                    if (returned && typeof returned.then === 'function') {
                        throw misuse('describe() cannot take an async function.');
                    }
                } finally {
                    open = parent;
                }
            };
        };
        var withEach = function(add) {
            return function(table) {
                if (!Array.isArray(table) || table.raw) {
                    throw misuse('each() needs an array of rows (tagged templates are not supported).');
                }
                return function(name, body) {
                    table.forEach(function(row, index) {
                        add(format(name, row, index), function() {
                            return body.apply(undefined, Array.isArray(row) ? row : [row]);
                        });
                    });
                };
            };
        };
        var build = function(make) {
            var result = make(null);
            result.only = make('only');
            result.skip = make('skip');
            [result, result.only, result.skip].forEach(function(fn) {
                fn.each = withEach(fn);
            });
            return result;
        };
        var hook = function(kind) {
            return function(body) {
                open[kind].push(body);
            };
        };
        var test = build(addTest);
        test.todo = function(name) {
            open.items.push({test: true, name: String(name), body: null, mode: 'skip'});
        };
        return {
            root: root,
            flags: flags,
            globals: {describe: build(addSuite), test: test, beforeEach: hook('beforeEach'), afterEach: hook('afterEach'),
                beforeAll: hook('beforeAll'), afterAll: hook('afterAll')},
        };
    };

    // Running them.

    var describeError = function(error) {
        var message;
        if (error && error.message !== undefined) {
            message = (error.testlab ? '' : (error.name || 'Error') + ': ') + String(error.message);
        } else {
            message = 'Thrown: ' + show(error);
        }
        var result = {message: cut(message)};
        if (error && error.testlab) {
            result.expected = error.testlab.expected;
            result.received = error.testlab.received;
        }
        return result;
    };

    // Runs a function of a test or a hook, with a done callback when it takes one.
    var call = function(body) {
        if (body.length > 0) {
            return settle(new Promise(function(done, fail) {
                var returned = body(function(error) {
                    if (error) {
                        fail(error);
                    } else {
                        done();
                    }
                });
                if (returned && typeof returned.then === 'function') {
                    returned.then(undefined, fail);
                }
            }));
        }
        return settle(body());
    };

    var runnable = function(item, skipped, only, anyOnly) {
        var skip = skipped || item.mode === 'skip';
        var chosen = only || item.mode === 'only';
        if (item.test) {
            return !skip && (!anyOnly || chosen);
        }
        return item.items.some(function(child) {
            return runnable(child, skip, chosen, anyOnly);
        });
    };

    var runTest = async function(item, before, after, broken) {
        var state = {assertions: 0, expected: null, pending: []};
        var errors = [];
        var attempt = async function(body) {
            try {
                await call(body);
            } catch (e) {
                errors.push(e);
            }
        };
        current = state;
        if (broken) {
            errors.push(broken.error);
        } else {
            for (var b = 0; b < before.length && !errors.length; b++) {
                await attempt(before[b]);
            }
            if (!errors.length) {
                await attempt(item.body);
            }
            for (var p = 0; p < state.pending.length; p++) {
                try {
                    await settle(state.pending[p]);
                } catch (e) {
                    errors.push(e);
                }
            }
            for (var a = 0; a < after.length; a++) {
                await attempt(after[a]);
            }
        }
        current = null;
        var wrongCount = state.expected === -1 ? state.assertions === 0
            : state.expected !== null && state.expected !== state.assertions;
        if (!errors.length && wrongCount) {
            errors.push(misuse('Expected ' + (state.expected === -1 ? 'at least one' : state.expected)
                + ' assertions, ' + state.assertions + ' were made.'));
        }
        var outcome = {assertions: state.assertions, status: errors.length ? 'fail' : 'pass'};
        return errors.length ? Object.assign(outcome, describeError(errors[0])) : outcome;
    };

    var runSuite = async function(suite, context, report) {
        var skipped = context.skipped || suite.mode === 'skip';
        var only = context.only || suite.mode === 'only';
        var broken = context.broken;
        var live = suite.items.some(function(item) {
            return runnable(item, skipped, only, context.anyOnly);
        });
        if (live && !broken) {
            try {
                for (var i = 0; i < suite.beforeAll.length; i++) {
                    await call(suite.beforeAll[i]);
                }
            } catch (e) {
                broken = {error: e};
            }
        }
        var before = context.before.concat(suite.beforeEach);
        var after = suite.afterEach.concat(context.after);
        for (var j = 0; j < suite.items.length; j++) {
            var item = suite.items[j];
            if (!item.test) {
                await runSuite(item, {file: context.file, names: context.names.concat([item.name]), before: before,
                    after: after, skipped: skipped, only: only, broken: broken, anyOnly: context.anyOnly}, report);
                continue;
            }
            if (report.tests.length >= MAX_TESTS) {
                return;
            }
            var entry = {file: context.file, name: context.names.concat([item.name]).join(' > '), status: 'skip',
                assertions: 0};
            report.tests.push(entry);
            if (runnable(item, skipped, only, context.anyOnly)) {
                Object.assign(entry, await runTest(item, before, after, broken));
            }
        }
        if (live && !context.broken) {
            try {
                for (var k = 0; k < suite.afterAll.length; k++) {
                    await call(suite.afterAll[k]);
                }
            } catch (e) {
                report.errors.push({file: context.file, message: describeError(e).message});
            }
        }
    };

    var runFile = async function(path, report) {
        clock.now = EPOCH;
        clock.fake = false;
        clock.timers = [];
        var collector = createCollector();
        try {
            createRegistry(collector.globals).load(path);
        } catch (e) {
            report.errors.push({file: path, message: describeError(e).message});
            return;
        }
        report.only = report.only || collector.flags.only;
        report.skip = report.skip || collector.flags.skip;
        await runSuite(collector.root, {file: path, names: [], before: [], after: [], skipped: false, only: false,
            broken: null, anyOnly: collector.flags.only}, report);
    };

    // The realm before the files of the exercise run.

    var define = function(name, value) {
        Object.defineProperty(global, name, {value: value, writable: true, configurable: true, enumerable: false});
    };

    var virtualise = function(seed) {
        var state = (seed >>> 0) || 0x9E3779B9;
        Math.random = function() {
            state = (state ^ (state << 13)) >>> 0;
            state = (state ^ (state >>> 17)) >>> 0;
            state = (state ^ (state << 5)) >>> 0;
            return state / 4294967296;
        };
        define('Date', class Date extends RealDate {
            constructor(...args) {
                if (args.length) {
                    super(...args);
                } else {
                    super(clock.now);
                }
            }

            static now() {
                return clock.now;
            }
        });
        define('setTimeout', function(fn, delay, ...args) {
            return addTimer(fn, delay, args, false);
        });
        define('setInterval', function(fn, delay, ...args) {
            return addTimer(fn, delay, args, true);
        });
        define('setImmediate', function(fn, ...args) {
            return addTimer(fn, 0, args, false);
        });
        define('clearTimeout', removeTimer);
        define('clearInterval', removeTimer);
        define('clearImmediate', removeTimer);
        define('queueMicrotask', function(fn) {
            Promise.resolve().then(fn);
        });
        var log = function(...args) {
            if (logs.length < MAX_LOGS) {
                logs.push(cut(args.map(function(a) {
                    return typeof a === 'string' ? a : show(a);
                }).join(' ')));
            }
        };
        define('console', {log: log, info: log, warn: log, error: log, debug: log, trace: log, table: log});
    };

    // Properties that programs commonly set on their own objects stay settable there although the prototype is frozen.
    var OVERRIDABLE = ['constructor', 'toString', 'toLocaleString', 'valueOf', 'toJSON', 'name', 'message',
        'hasOwnProperty'];

    var harden = function(proto) {
        OVERRIDABLE.forEach(function(key) {
            var d = Object.getOwnPropertyDescriptor(proto, key);
            if (!d || !d.configurable || !('value' in d)) {
                return;
            }
            Object.defineProperty(proto, key, {
                configurable: false,
                enumerable: d.enumerable,
                get: function() {
                    return d.value;
                },
                set: function(value) {
                    if (this !== proto) {
                        Object.defineProperty(this, key,
                            {value: value, writable: true, configurable: true, enumerable: true});
                    }
                },
            });
        });
        Object.freeze(proto);
    };

    var lockdown = function() {
        // The text of a function would let a test read the code under test instead of testing what it does.
        Object.defineProperty(Function.prototype, 'toString', {value: function toString() {
            return 'function () { [hidden] }';
        }});
        // Stack traces would give line and column of the code.
        Error.stackTraceLimit = 0;

        // Frozen, so that no file can change what the framework relies on.
        var constructors = [Object, Function, Array, String, Number, Boolean, Symbol, BigInt, Error, EvalError, RangeError,
            ReferenceError, SyntaxError, TypeError, URIError, RegExp, Map, Set, WeakMap, WeakSet, Promise];
        constructors.forEach(function(type) {
            harden(type.prototype);
            if (type !== RegExp) {
                Object.freeze(type);
            }
        });
        [[][Symbol.iterator](), new Map()[Symbol.iterator](), new Set()[Symbol.iterator](), ''[Symbol.iterator]()]
            .forEach(function(iterator) {
                var proto = Object.getPrototypeOf(iterator);
                Object.freeze(proto);
                Object.freeze(Object.getPrototypeOf(proto));
            });
        var names = constructors.map(function(type) {
            return type.name;
        });
        Object.freeze(JSON);
        Object.freeze(Reflect);
        names.concat(['JSON', 'Reflect']).forEach(function(name) {
            // With the value: a context of Node.js loses it when a global is redefined without one.
            Object.defineProperty(global, name, {value: global[name], writable: false, configurable: false,
                enumerable: false});
        });
    };

    var testFiles = function() {
        return Array.from(modules.keys()).filter(function(path) {
            return /^tests\/.*\.js$/.test(path) && /\.(test|spec)\.js$/.test(path);
        }).sort();
    };

    var result = '';

    // The counters of one file; a file sees only its own, a test file none.
    var cover = function(path, statements, branches) {
        var ran = new Uint8Array(statements.length);
        var taken = new Uint8Array(branches.length);
        counters.set(path, {statements: statements, branches: branches, ran: ran, taken: taken,
            counter: Object.freeze({
                s: function(i) {
                    ran[i] = 1;
                },
                a: function(i) {
                    taken[i] = 1;
                },
                b: function(i, value) {
                    taken[i] = 1;
                    return value;
                },
                t: function(yes, no, value) {
                    taken[value ? yes : no] = 1;
                    return value;
                },
            })});
    };

    // What of the measured files ran: [covered, total] and the lines where something did not.
    var coverage = function() {
        return Array.from(counters.keys()).sort().map(function(path) {
            var file = counters.get(path);
            var missed = new Set();
            var count = function(lines, hits) {
                var covered = 0;
                lines.forEach(function(line, i) {
                    if (hits[i]) {
                        covered++;
                    } else {
                        missed.add(line);
                    }
                });
                return [covered, lines.length];
            };
            return {file: path, statements: count(file.statements, file.ran), branches: count(file.branches, file.taken),
                lines: Array.from(missed).sort(function(a, b) {
                    return a - b;
                })};
        });
    };

    var start = function(options, done) {
        delete global.__testlab;
        // Defined before any file runs, so that no file can put its own report there.
        Object.defineProperty(global, '__testlab_result', {configurable: false, get: function() {
            return result;
        }});
        var report = {tests: [], errors: [], only: false, skip: false};
        var finish = function() {
            report.passed = 0;
            report.failed = 0;
            report.skipped = 0;
            report.tests.forEach(function(t) {
                report[{pass: 'passed', fail: 'failed', skip: 'skipped'}[t.status]]++;
            });
            report.logs = logs;
            if (counters.size) {
                report.coverage = coverage();
            }
            result = JSON.stringify(report);
            if (done) {
                done(result);
            }
        };
        virtualise(options.seed || 0);
        lockdown();
        var all = async function() {
            var files = testFiles();
            for (var i = 0; i < files.length; i++) {
                await runFile(files[i], report);
            }
        };
        all().then(finish, function(e) {
            report.errors.push({file: '', message: describeError(e).message});
            finish();
        });
    };

    define('__testlab', {
        define: function(path, factory) {
            modules.set(path, factory);
        },
        cover: cover,
        start: start,
        // For the scripts that extend the framework (service.js) before the files of the exercise run.
        builtin: function(name, value) {
            builtins[name] = value;
        },
        matcher: function(name, test) {
            MATCHERS[name] = test;
        },
    });
})(globalThis);
