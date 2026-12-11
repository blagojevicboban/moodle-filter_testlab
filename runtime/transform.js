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
 * Turns one file of an exercise into the body of a CommonJS module: import and export become require and exports, with
 * live bindings, and jest.mock calls are moved above the imports.
 *
 * A plain script: AMD module in the browser, the global testlabTransform on the CodeLab runner.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function(root, factory) {
    'use strict';
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else {
        root.testlabTransform = factory();
    }
})(this, function() {
    'use strict';

    var isNode = function(value) {
        return !!value && typeof value.type === 'string';
    };

    var children = function(node) {
        var result = [];
        Object.keys(node).forEach(function(key) {
            var value = node[key];
            if (Array.isArray(value)) {
                value.filter(isNode).forEach(function(item) {
                    result.push(item);
                });
            } else if (isNode(value)) {
                result.push(value);
            }
        });
        return result;
    };

    // Names bound by a pattern: a, {a, b: c}, [d], ...e, f = 1.
    var patternNames = function(pattern, names) {
        if (!pattern) {
            return;
        }
        if (pattern.type === 'Identifier') {
            names.push(pattern.name);
        } else if (pattern.type === 'ObjectPattern') {
            pattern.properties.forEach(function(p) {
                patternNames(p.type === 'RestElement' ? p.argument : p.value, names);
            });
        } else if (pattern.type === 'ArrayPattern') {
            pattern.elements.forEach(function(e) {
                patternNames(e, names);
            });
        } else if (pattern.type === 'RestElement') {
            patternNames(pattern.argument, names);
        } else if (pattern.type === 'AssignmentPattern') {
            patternNames(pattern.left, names);
        }
    };

    // The var declarations of a function, wherever they stand in it.
    var varNames = function(node, names) {
        children(node).forEach(function(child) {
            if (/Function/.test(child.type)) {
                return;
            }
            if (child.type === 'VariableDeclaration' && child.kind === 'var') {
                child.declarations.forEach(function(d) {
                    patternNames(d.id, names);
                });
            }
            varNames(child, names);
        });
    };

    // Names that a node declares for the code inside it.
    var scopeNames = function(node) {
        var names = [];
        var statements = [];
        if (/Function/.test(node.type)) {
            node.params.forEach(function(p) {
                patternNames(p, names);
            });
            if (node.id) {
                names.push(node.id.name);
            }
            varNames(node, names);
        } else if (node.type === 'BlockStatement' || node.type === 'StaticBlock') {
            statements = node.body;
        } else if (node.type === 'SwitchStatement') {
            node.cases.forEach(function(c) {
                statements = statements.concat(c.consequent);
            });
        } else if (node.type === 'CatchClause') {
            patternNames(node.param, names);
        } else if (node.type === 'ForStatement' || node.type === 'ForInStatement' || node.type === 'ForOfStatement') {
            statements = [node.init || node.left].filter(Boolean);
        } else if (node.type === 'ClassExpression' && node.id) {
            names.push(node.id.name);
        }
        statements.forEach(function(s) {
            if (s.type === 'VariableDeclaration') {
                s.declarations.forEach(function(d) {
                    patternNames(d.id, names);
                });
            } else if ((s.type === 'FunctionDeclaration' || s.type === 'ClassDeclaration') && s.id) {
                names.push(s.id.name);
            }
        });
        return names;
    };

    var isJestMock = function(statement) {
        var call = statement.type === 'ExpressionStatement' && statement.expression;
        return !!call && call.type === 'CallExpression' && call.callee.type === 'MemberExpression'
            && call.callee.object.name === 'jest' && call.callee.property.name === 'mock';
    };

    var quote = function(text) {
        return JSON.stringify(String(text));
    };

    var nameOf = function(node) {
        return node.type === 'Identifier' ? node.name : node.value;
    };

    var member = function(object, name) {
        return object + '[' + quote(name) + ']';
    };

    /**
     * Transform one file.
     *
     * @param {object} acorn the parser
     * @param {string} source
     * @returns {{code: string}|{error: string}}
     */
    var transform = function(acorn, source) {
        var ast;
        try {
            ast = acorn.parse(source, {ecmaVersion: 'latest', sourceType: 'module'});
        } catch (e) {
            return {error: 'SyntaxError: ' + e.message};
        }

        var edits = [];
        var hoisted = [];
        var requires = [];
        var getters = [];
        var bindings = Object.create(null);
        var failure = null;
        var counter = 0;

        var edit = function(start, end, text) {
            edits.push({start: start, end: end, text: text});
        };
        var importFrom = function(literal) {
            var name = '__testlab_i' + counter++;
            requires.push('const ' + name + ' = require(' + quote(literal.value) + ');');
            return name;
        };
        var exportAs = function(name, expression) {
            getters.push('__esm.set(' + quote(name) + ', () => ' + expression + ');');
        };

        // Imports first: the references to them are rewritten in the walk.
        ast.body.forEach(function(node) {
            if (node.type !== 'ImportDeclaration') {
                return;
            }
            var from = importFrom(node.source);
            node.specifiers.forEach(function(s) {
                if (s.type === 'ImportDefaultSpecifier') {
                    requires.push('const ' + from + '_default = __esm.interop(' + from + ');');
                    bindings[s.local.name] = from + '_default["default"]';
                } else if (s.type === 'ImportNamespaceSpecifier') {
                    bindings[s.local.name] = from;
                } else {
                    bindings[s.local.name] = member(from, nameOf(s.imported));
                }
            });
            edit(node.start, node.end, ';');
        });

        // Every binding is a member access: parentheses would join with a previous line without a semicolon.
        var walk = function(node, shadowed) {
            if (node.type === 'ImportExpression' || node.type === 'MetaProperty' && node.meta.name === 'import') {
                failure = 'Dynamic import() and import.meta are not supported.';
                return;
            }
            if (node.type === 'AwaitExpression' && !shadowed.inFunction) {
                failure = 'await outside of a function is not supported.';
                return;
            }
            if (node.type === 'Identifier') {
                if (bindings[node.name] && !shadowed.names[node.name]) {
                    edit(node.start, node.end, bindings[node.name]);
                }
                return;
            }
            if (node.type === 'ImportDeclaration' || node.type === 'ExportAllDeclaration') {
                return;
            }
            if (node.type === 'MemberExpression') {
                walk(node.object, shadowed);
                if (node.computed) {
                    walk(node.property, shadowed);
                }
                return;
            }
            if (node.type === 'Property' && node.shorthand && node.value.type === 'Identifier') {
                if (bindings[node.value.name] && !shadowed.names[node.value.name]) {
                    edit(node.start, node.end, node.value.name + ': ' + bindings[node.value.name]);
                }
                return;
            }
            if (node.type === 'Property' || node.type === 'MethodDefinition' || node.type === 'PropertyDefinition') {
                if (node.computed) {
                    walk(node.key, shadowed);
                }
                if (node.value) {
                    walk(node.value, shadowed);
                }
                return;
            }
            if (node.type === 'LabeledStatement') {
                walk(node.body, shadowed);
                return;
            }
            if (node.type === 'BreakStatement' || node.type === 'ContinueStatement') {
                return;
            }
            var inside = shadowed;
            var names = scopeNames(node);
            var isFunction = /Function/.test(node.type);
            if (names.length || isFunction) {
                inside = {names: Object.create(shadowed.names), inFunction: shadowed.inFunction || isFunction};
                names.forEach(function(n) {
                    inside.names[n] = true;
                });
            }
            children(node).forEach(function(child) {
                walk(child, inside);
            });
        };

        ast.body.forEach(function(node) {
            if (isJestMock(node)) {
                hoisted.push(node);
                return;
            }
            if (node.type === 'ExportNamedDeclaration') {
                var declaration = node.declaration;
                if (declaration) {
                    var names = [];
                    if (declaration.type === 'VariableDeclaration') {
                        declaration.declarations.forEach(function(d) {
                            patternNames(d.id, names);
                        });
                    } else {
                        names.push(declaration.id.name);
                    }
                    names.forEach(function(n) {
                        exportAs(n, n);
                    });
                    edit(node.start, declaration.start, '');
                    walk(declaration, {names: Object.create(null), inFunction: false});
                } else {
                    var from = node.source ? importFrom(node.source) : null;
                    node.specifiers.forEach(function(s) {
                        var local = nameOf(s.local);
                        exportAs(nameOf(s.exported), from ? member(from, local) : bindings[local] || local);
                    });
                    edit(node.start, node.end, ';');
                }
                return;
            }
            if (node.type === 'ExportDefaultDeclaration') {
                var value = node.declaration;
                if (/Declaration$/.test(value.type) && value.id) {
                    exportAs('default', value.id.name);
                    edit(node.start, value.start, '');
                } else {
                    exportAs('default', '__testlab_default');
                    edit(node.start, value.start, 'const __testlab_default = ');
                    edit(node.end, node.end, ';');
                }
                walk(value, {names: Object.create(null), inFunction: false});
                return;
            }
            if (node.type === 'ExportAllDeclaration') {
                var all = importFrom(node.source);
                if (node.exported) {
                    exportAs(nameOf(node.exported), all);
                } else {
                    requires.push('__esm.star(' + all + ');');
                }
                edit(node.start, node.end, ';');
                return;
            }
            walk(node, {names: Object.create(null), inFunction: false});
        });

        // The hoisted calls are rewritten like the rest, then moved above the requires of the imports.
        var apply = function(start, end) {
            var inner = edits.filter(function(e) {
                return e.start >= start && e.end <= end;
            }).sort(function(a, b) {
                return a.start - b.start || a.end - b.end;
            });
            var out = '';
            var at = start;
            inner.forEach(function(e) {
                out += source.slice(at, e.start) + e.text;
                at = e.end;
            });
            return out + source.slice(at, end);
        };
        var mocks = hoisted.map(function(node) {
            walk(node, {names: Object.create(null), inFunction: false});
            return apply(node.start, node.end);
        });
        if (failure) {
            return {error: 'SyntaxError: ' + failure};
        }
        hoisted.forEach(function(node) {
            edits = edits.filter(function(e) {
                return e.start < node.start || e.end > node.end;
            });
            edit(node.start, node.end, ';');
        });

        var head = (getters.length ? ['__esm.mark();'].concat(getters) : []).concat(mocks, requires);
        return {code: head.join('\n') + (head.length ? '\n' : '') + apply(0, source.length)};
    };

    return {transform: transform};
});
