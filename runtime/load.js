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
 * The load simulator of the module load: a model of a server (workers, a waiting room, a cache, a database with a pool of
 * connections, locks) and a plan of virtual users (ramp-up, think time, a sequence of requests), run in virtual milliseconds.
 *
 * A plain script that runs in the realm of the framework (jest.js) before the files of the exercise. It registers the module
 * 'testlab/load' that the tests require. No network, no real time, no Math.random: the only chance is xorshift32 with the seed
 * of the plan, so the same model and plan always give the same numbers, in the browser, in Node.js and on the runner.
 *
 * Documented in docs/SEMANTICS.md, section 12.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function(root) {
    'use strict';

    /* eslint-disable no-bitwise */

    var LIMITS = {users: 5000, duration: 600, requests: 300000, workers: 1000, queue: 100000, connections: 1000, steps: 50};
    var DEFAULT_TIMEOUT = 5000;
    var REFUSE_MS = 1;

    var has = function(object, key) {
        return Object.prototype.hasOwnProperty.call(object, key);
    };

    var isObject = function(value) {
        return !!value && typeof value === 'object' && !Array.isArray(value);
    };

    var fail = function(message) {
        throw new Error('load: ' + message);
    };

    /**
     * A number that is a whole number from min to max, or the default when it is missing.
     *
     * @param {object} object
     * @param {string} key
     * @param {number} fallback
     * @param {number} min
     * @param {number} max
     * @param {string} where for the message
     * @returns {number}
     */
    var whole = function(object, key, fallback, min, max, where) {
        if (!has(object, key) || object[key] === undefined) {
            return fallback;
        }
        var value = object[key];
        if (typeof value !== 'number' || Math.floor(value) !== value || value < min || value > max) {
            fail(where + key + ' must be a whole number from ' + min + ' to ' + max);
        }
        return value;
    };

    var fraction = function(object, key, fallback, where) {
        if (!has(object, key) || object[key] === undefined) {
            return fallback;
        }
        var value = object[key];
        if (typeof value !== 'number' || !(value >= 0 && value <= 1)) {
            fail(where + key + ' must be a number from 0 to 1');
        }
        return value;
    };

    // xorshift32, the same sequence as the engine of the other modules.
    var createRandom = function(seed) {
        var state = (seed >>> 0) === 0 ? 0x9E3779B9 : seed >>> 0;
        return function() {
            var x = state | 0;
            x ^= x << 13;
            x ^= x >>> 17;
            x ^= x << 5;
            state = x >>> 0;
            return state;
        };
    };

    /**
     * The value below which p percent of the sorted numbers fall (nearest rank).
     *
     * @param {number[]} sorted ascending
     * @param {number} p from 0 to 100
     * @returns {number} 0 for no numbers
     */
    var rank = function(sorted, p) {
        if (!sorted.length) {
            return 0;
        }
        var index = Math.ceil(p / 100 * sorted.length) - 1;
        return sorted[Math.min(sorted.length - 1, Math.max(0, index))];
    };

    var percentile = function(values, p) {
        if (!Array.isArray(values) || typeof p !== 'number' || p < 0 || p > 100) {
            fail('percentile(values, p) needs an array and p from 0 to 100');
        }
        return rank(values.slice().sort(function(a, b) {
            return a - b;
        }), p);
    };

    var round = function(value, places) {
        var scale = Math.pow(10, places);
        return Math.round(value * scale) / scale;
    };

    // A binary heap of events ordered by time, then by the order they were made in.
    var createQueue = function() {
        var heap = [];
        var counter = 0;
        var before = function(a, b) {
            return a.time < b.time || a.time === b.time && a.order < b.order;
        };
        return {
            push: function(time, run) {
                var event = {time: time, order: counter++, run: run};
                var i = heap.push(event) - 1;
                while (i > 0) {
                    var parent = (i - 1) >> 1;
                    if (!before(heap[i], heap[parent])) {
                        break;
                    }
                    var swap = heap[i];
                    heap[i] = heap[parent];
                    heap[parent] = swap;
                    i = parent;
                }
            },
            pop: function() {
                if (!heap.length) {
                    return null;
                }
                var top = heap[0];
                var last = heap.pop();
                if (heap.length) {
                    heap[0] = last;
                    var i = 0;
                    for (;;) {
                        var left = 2 * i + 1;
                        var smallest = i;
                        if (left < heap.length && before(heap[left], heap[smallest])) {
                            smallest = left;
                        }
                        if (left + 1 < heap.length && before(heap[left + 1], heap[smallest])) {
                            smallest = left + 1;
                        }
                        if (smallest === i) {
                            break;
                        }
                        var swap = heap[i];
                        heap[i] = heap[smallest];
                        heap[smallest] = swap;
                        i = smallest;
                    }
                }
                return top;
            },
        };
    };

    /**
     * Check the model of a server and fill in the defaults.
     *
     * @param {object} system
     * @returns {object}
     */
    var readSystem = function(system) {
        if (!isObject(system)) {
            fail('the system must be an object');
        }
        var read = {
            name: typeof system.name === 'string' ? system.name : '',
            workers: whole(system, 'workers', 4, 1, LIMITS.workers, 'system.'),
            queue: whole(system, 'queue', 50, 0, LIMITS.queue, 'system.'),
            timeout: whole(system, 'timeout', DEFAULT_TIMEOUT, 1, 3600000, 'system.'),
            errorRate: fraction(system, 'errorRate', 0, 'system.'),
            db: null,
            endpoints: {},
        };
        if (has(system, 'db') && system.db !== undefined) {
            if (!isObject(system.db)) {
                fail('system.db must be an object');
            }
            read.db = {
                connections: whole(system.db, 'connections', 4, 1, LIMITS.connections, 'system.db.'),
                indexMs: whole(system.db, 'indexMs', 2, 0, 100000, 'system.db.'),
                scanRowsPerMs: whole(system.db, 'scanRowsPerMs', 1000, 1, 100000000, 'system.db.'),
                fetchRowsPerMs: whole(system.db, 'fetchRowsPerMs', 2000, 1, 100000000, 'system.db.'),
            };
        }
        if (!isObject(system.endpoints) || !Object.keys(system.endpoints).length) {
            fail('system.endpoints needs at least one endpoint');
        }
        Object.keys(system.endpoints).forEach(function(url) {
            var e = system.endpoints[url];
            var where = 'endpoint ' + url + ': ';
            if (!isObject(e)) {
                fail(where + 'must be an object');
            }
            var endpoint = {
                ms: whole(e, 'ms', 10, 0, 3600000, where),
                jitter: whole(e, 'jitter', 0, 0, 3600000, where),
                cache: null,
                db: null,
                lock: null,
            };
            if (has(e, 'cache') && e.cache !== undefined) {
                endpoint.cache = {
                    hitRate: fraction(e.cache, 'hitRate', 0, where + 'cache.'),
                    ms: whole(e.cache, 'ms', 1, 0, 3600000, where + 'cache.'),
                };
            }
            if (has(e, 'db') && e.db !== undefined) {
                if (!read.db) {
                    fail(where + 'uses db, but the system has no db');
                }
                endpoint.db = {
                    queries: whole(e.db, 'queries', 1, 0, 100, where + 'db.'),
                    rows: whole(e.db, 'rows', 1000, 0, 2000000000, where + 'db.'),
                    returns: whole(e.db, 'returns', 1, 0, 2000000000, where + 'db.'),
                    indexed: e.db.indexed === true,
                };
            }
            if (has(e, 'lock') && e.lock !== undefined) {
                if (!isObject(e.lock) || typeof e.lock.name !== 'string' || e.lock.name === '') {
                    fail(where + 'lock needs a name');
                }
                endpoint.lock = {name: e.lock.name, ms: whole(e.lock, 'ms', 10, 0, 3600000, where + 'lock.')};
            }
            read.endpoints[url] = endpoint;
        });
        return read;
    };

    /**
     * Check the plan of the virtual users and fill in the defaults.
     *
     * @param {object} plan
     * @param {object} system the model, already read
     * @returns {object}
     */
    var readPlan = function(plan, system) {
        if (!isObject(plan)) {
            fail('the plan must be an object');
        }
        var read = {
            users: whole(plan, 'users', 10, 1, LIMITS.users, 'plan.'),
            rampUp: whole(plan, 'rampUp', 0, 0, LIMITS.duration, 'plan.'),
            duration: whole(plan, 'duration', 30, 1, LIMITS.duration, 'plan.'),
            think: whole(plan, 'think', 1000, 0, 3600000, 'plan.'),
            thinkJitter: whole(plan, 'thinkJitter', 0, 0, 3600000, 'plan.'),
            loops: whole(plan, 'loops', 0, 0, 1000000, 'plan.'),
            seed: whole(plan, 'seed', 1, 0, 4294967295, 'plan.'),
            steps: [],
        };
        if (read.rampUp > read.duration) {
            fail('plan.rampUp cannot be longer than plan.duration');
        }
        if (!Array.isArray(plan.steps) || !plan.steps.length || plan.steps.length > LIMITS.steps) {
            fail('plan.steps needs 1 to ' + LIMITS.steps + ' addresses');
        }
        plan.steps.forEach(function(step) {
            var url = typeof step === 'string' ? step : isObject(step) ? step.url : null;
            if (typeof url !== 'string' || !has(system.endpoints, url)) {
                fail('plan.steps: the system has no endpoint ' + String(url));
            }
            read.steps.push(url);
        });
        return read;
    };

    /**
     * Run a plan against a model.
     *
     * @param {object} systemInput the model of the server
     * @param {object} planInput the plan of the virtual users
     * @returns {object} requests, errors, errorRate, throughput, mean, min, max, p50, p90, p95, p99, endpoints, timeline,
     *     utilization, maxQueue
     */
    var simulate = function(systemInput, planInput) {
        var system = readSystem(systemInput);
        var plan = readPlan(planInput, system);
        var random = createRandom(plan.seed);
        var events = createQueue();
        var stopAt = plan.duration * 1000;
        var records = [];
        var sent = 0;

        var busy = 0;
        var waiting = [];
        var maxBusy = 0;
        var maxQueue = 0;
        var resources = Object.create(null);
        var resource = function(name, capacity) {
            if (!resources[name]) {
                resources[name] = {capacity: capacity, busy: 0, waiting: [], max: 0};
            }
            return resources[name];
        };
        if (system.db) {
            resource('db', system.db.connections);
        }
        var activeUsers = 0;
        var sampled = [];
        var workedMs = 0;
        var dbMs = 0;
        var lastBusyAt = 0;
        var account = function(now) {
            workedMs += busy * (now - lastBusyAt);
            dbMs += (resources.db ? resources.db.busy : 0) * (now - lastBusyAt);
            lastBusyAt = now;
        };

        var jitter = function(base, spread) {
            return spread ? Math.max(0, base - spread + random() % (2 * spread + 1)) : base;
        };

        // The stages of a request: a delay, then database queries, then a lock. A cache hit is a short delay only.
        var stagesOf = function(url) {
            var e = system.endpoints[url];
            if (e.cache && e.cache.hitRate > 0 && random() % 10000 < Math.round(e.cache.hitRate * 10000)) {
                return [{ms: e.cache.ms}];
            }
            var stages = [{ms: jitter(e.ms, e.jitter)}];
            if (e.db) {
                var each = e.db.indexed ? system.db.indexMs
                    : Math.max(system.db.indexMs, Math.ceil(e.db.rows / system.db.scanRowsPerMs));
                var ms = each + Math.ceil(e.db.returns / system.db.fetchRowsPerMs);
                for (var q = 0; q < e.db.queries; q++) {
                    stages.push({ms: ms, resource: 'db'});
                }
            }
            if (e.lock) {
                stages.push({ms: e.lock.ms, resource: 'lock:' + e.lock.name, capacity: 1});
            }
            return stages;
        };

        var nextUser;
        var finish;

        var runStage;
        var stageDone = function(req, now) {
            var stage = req.stages[req.index];
            if (stage.resource) {
                var held = resources[stage.resource];
                account(now);
                held.busy--;
                if (held.waiting.length) {
                    var next = held.waiting.shift();
                    held.busy++;
                    held.max = Math.max(held.max, held.busy);
                    var wait = next.stages[next.index];
                    events.push(now + wait.ms, function(at) {
                        stageDone(next, at);
                    });
                }
            }
            req.index++;
            runStage(req, now);
        };

        var begin = function(req, now) {
            account(now);
            busy++;
            maxBusy = Math.max(maxBusy, busy);
            req.running = true;
            req.stages = stagesOf(req.url);
            req.index = 0;
            runStage(req, now);
        };

        var complete = function(req, now) {
            account(now);
            busy--;
            if (!req.abandoned) {
                finish(req, req.fails ? 500 : 200, now);
            }
            if (waiting.length) {
                begin(waiting.shift(), now);
            }
        };

        runStage = function(req, now) {
            if (req.index >= req.stages.length) {
                complete(req, now);
                return;
            }
            var stage = req.stages[req.index];
            if (stage.resource) {
                var held = resource(stage.resource, stage.capacity || 1);
                if (held.busy >= held.capacity) {
                    held.waiting.push(req);
                    return;
                }
                account(now);
                held.busy++;
                held.max = Math.max(held.max, held.busy);
            }
            events.push(now + stage.ms, function(at) {
                stageDone(req, at);
            });
        };

        var timeoutOf = function(req, now) {
            if (req.done) {
                return;
            }
            var at = waiting.indexOf(req);
            if (at >= 0) {
                waiting.splice(at, 1);
            }
            // A request that is being handled goes on to use its worker, but nobody waits for the answer.
            req.abandoned = req.running;
            finish(req, 0, now);
        };

        finish = function(req, status, now) {
            if (req.done) {
                return;
            }
            req.done = true;
            records.push({url: req.url, status: status, sentAt: req.sentAt, doneAt: now, time: now - req.sentAt});
            nextUser(req.user, now);
        };

        var send = function(user, now) {
            if (sent >= LIMITS.requests) {
                fail('more than ' + LIMITS.requests + ' requests; use fewer users, a shorter test or a longer think time');
            }
            sent++;
            var url = plan.steps[user.step % plan.steps.length];
            user.step++;
            var req = {user: user, url: url, sentAt: now, done: false, running: false, abandoned: false,
                fails: system.errorRate > 0 && random() % 10000 < Math.round(system.errorRate * 10000)};
            events.push(now + system.timeout, function(at) {
                timeoutOf(req, at);
            });
            if (busy < system.workers) {
                begin(req, now);
            } else if (waiting.length < system.queue) {
                waiting.push(req);
                maxQueue = Math.max(maxQueue, waiting.length);
            } else {
                // The waiting room is full: the server refuses at once.
                events.push(now + REFUSE_MS, function(at) {
                    finish(req, 503, at);
                });
            }
        };

        nextUser = function(user, now) {
            var turns = plan.steps.length;
            if (plan.loops && user.step >= plan.loops * turns) {
                activeUsers--;
                return;
            }
            var at = now + jitter(plan.think, plan.thinkJitter);
            if (at >= stopAt) {
                activeUsers--;
                return;
            }
            events.push(at, function(when) {
                send(user, when);
            });
        };

        for (var k = 0; k < plan.users; k++) {
            var user = {step: 0};
            var start = Math.floor(k * plan.rampUp * 1000 / plan.users);
            activeUsers++;
            events.push(start, function(at) {
                send(this, at);
            }.bind(user));
        }

        // One snapshot of the server a second, while the test lasts.
        var snapshot = function(now) {
            sampled.push({busy: busy, queued: waiting.length, db: resources.db ? resources.db.busy : 0});
            if (now + 1000 < stopAt) {
                events.push(now + 1000, snapshot);
            }
        };
        events.push(1000, snapshot);

        for (var event = events.pop(); event; event = events.pop()) {
            event.run(event.time);
        }
        // The end is the last answer or the last moment a worker was busy, not the timers of the users who had been answered.
        var end = Math.max(lastBusyAt, records.reduce(function(latest, r) {
            return Math.max(latest, r.doneAt);
        }, 0));
        account(end);

        // A refusal is an error, but it says nothing about how fast the server is: its time is left out of the times.
        var answered = records.filter(function(r) {
            return r.status !== 503;
        });
        var times = answered.map(function(r) {
            return r.time;
        }).sort(function(a, b) {
            return a - b;
        });
        var failed = records.filter(function(r) {
            return r.status !== 200;
        }).length;
        var good = records.length - failed;
        var total = times.reduce(function(sum, t) {
            return sum + t;
        }, 0);
        var byUrl = Object.create(null);
        records.forEach(function(r) {
            if (!byUrl[r.url]) {
                byUrl[r.url] = {times: [], errors: 0, requests: 0};
            }
            byUrl[r.url].requests++;
            byUrl[r.url].errors += r.status === 200 ? 0 : 1;
            if (r.status !== 503) {
                byUrl[r.url].times.push(r.time);
            }
        });
        var endpoints = {};
        Object.keys(byUrl).forEach(function(url) {
            var list = byUrl[url].times.sort(function(a, b) {
                return a - b;
            });
            endpoints[url] = {
                requests: byUrl[url].requests,
                errors: byUrl[url].errors,
                mean: list.length ? round(list.reduce(function(sum, t) {
                    return sum + t;
                }, 0) / list.length, 1) : 0,
                p95: rank(list, 95),
            };
        });

        var seconds = Math.max(1, Math.ceil(Math.max(end, stopAt) / 1000));
        var timeline = [];
        for (var s = 0; s < seconds; s++) {
            var inSecond = records.filter(function(r) {
                return r.doneAt >= s * 1000 && r.doneAt < (s + 1) * 1000;
            });
            var inTimes = inSecond.filter(function(r) {
                return r.status !== 503;
            }).map(function(r) {
                return r.time;
            }).sort(function(a, b) {
                return a - b;
            });
            var shot = sampled[s] || {busy: 0, queued: 0, db: 0};
            // The users that have started by the end of the second (they all run until the test ends).
            var started = plan.rampUp ? Math.min(plan.users, Math.ceil(plan.users * (s + 1) / plan.rampUp)) : plan.users;
            timeline.push({
                t: s + 1,
                users: s * 1000 < stopAt ? started : 0,
                throughput: inSecond.length - inSecond.filter(function(r) {
                    return r.status !== 200;
                }).length,
                errors: inSecond.filter(function(r) {
                    return r.status !== 200;
                }).length,
                p95: rank(inTimes, 95),
                busy: shot.busy,
                queued: shot.queued,
            });
        }

        return {
            requests: records.length,
            errors: failed,
            errorRate: records.length ? round(failed / records.length, 4) : 0,
            throughput: round(good / (Math.max(end, 1) / 1000), 2),
            mean: times.length ? round(total / times.length, 1) : 0,
            min: times.length ? times[0] : 0,
            max: times.length ? times[times.length - 1] : 0,
            p50: rank(times, 50),
            p90: rank(times, 90),
            p95: rank(times, 95),
            p99: rank(times, 99),
            endpoints: endpoints,
            timeline: timeline,
            utilization: {
                workers: end ? round(workedMs / (end * system.workers), 3) : 0,
                db: resources.db && end ? round(dbMs / (end * resources.db.capacity), 3) : 0,
            },
            maxBusy: maxBusy,
            maxQueue: maxQueue,
            duration: round(end / 1000, 3),
        };
    };

    /**
     * The largest number of users the system serves within the limits, found by halving (it assumes that the system does
     * not get better with more users).
     *
     * @param {object} system
     * @param {object} plan the plan; its users are replaced
     * @param {object} limits p95 (ms), p99, errorRate (0 to 1), from, to (the range of users)
     * @returns {number} 0 when even the smallest number of users is too much
     */
    var capacity = function(system, plan, limits) {
        if (!isObject(limits)) {
            fail('capacity(system, plan, limits) needs limits');
        }
        var low = whole(limits, 'from', 1, 1, LIMITS.users, 'limits.');
        var high = whole(limits, 'to', 500, low, LIMITS.users, 'limits.');
        var p95 = whole(limits, 'p95', 1000000, 0, 3600000, 'limits.');
        var p99 = whole(limits, 'p99', 1000000, 0, 3600000, 'limits.');
        var errorRate = fraction(limits, 'errorRate', 0.01, 'limits.');
        var fine = function(users) {
            var result = simulate(system, Object.assign({}, plan, {users: users}));
            return result.p95 <= p95 && result.p99 <= p99 && result.errorRate <= errorRate;
        };
        if (!fine(low)) {
            return 0;
        }
        if (fine(high)) {
            return high;
        }
        while (high - low > 1) {
            var middle = Math.floor((low + high) / 2);
            if (fine(middle)) {
                low = middle;
            } else {
                high = middle;
            }
        }
        return low;
    };

    var api = {simulate: simulate, capacity: capacity, percentile: percentile, LIMITS: LIMITS};

    var host = root.__testlab;
    if (host && typeof host.builtin === 'function') {
        host.builtin('testlab/load', {simulate: simulate, capacity: capacity, percentile: percentile});
    } else {
        root.testlabLoad = api;
    }
})(this);
