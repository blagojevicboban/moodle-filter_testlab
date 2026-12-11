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
 * Coverage of JavaScript files: puts counters into a source file before transform.js turns it into a module.
 *
 * A statement counts when it starts to run. A branch is an outcome of an if or of ?:, a case of a switch, or an operand
 * of &&, || and ??. The body of an arrow function written as an expression counts as a statement.
 *
 * A plain script: AMD module in the browser, the global testlabCover on the CodeLab runner.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
(function(root, factory) {
    'use strict';
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else {
        root.testlabCover = factory();
    }
})(this, function() {
    'use strict';

    /** The name of the counter in a file; the module factory receives it as a parameter. */
    var COUNTER = '__testlab_c';

    var SKIPPED = ['FunctionDeclaration', 'ClassDeclaration', 'BlockStatement', 'EmptyStatement', 'ImportDeclaration',
        'ExportAllDeclaration'];

    var isNode = function(value) {
        return !!value && typeof value.type === 'string';
    };

    /**
     * Instrument one file.
     *
     * @param {object} acorn the parser
     * @param {string} source
     * @returns {{code: string, statements: number[], branches: number[]}|null} the lines of the statements and of the
     *     branches by number; null when the file cannot be read
     */
    var instrument = function(acorn, source) {
        var ast;
        try {
            ast = acorn.parse(source, {ecmaVersion: 'latest', sourceType: 'module', locations: true});
        } catch (e) {
            return null;
        }
        var statements = [];
        var branches = [];
        // Texts to insert: at one place the closing ones of inner nodes come first, then the opening ones of outer nodes.
        var inserts = [];
        var open = function(at, text, depth) {
            inserts.push({at: at, text: text, order: 1, depth: depth});
        };
        var close = function(at, text, depth) {
            inserts.push({at: at, text: text, order: 0, depth: -depth});
        };
        var wrap = function(node, before, after, depth) {
            open(node.start, before, depth);
            close(node.end, after, depth);
        };
        var statement = function(node) {
            statements.push(node.loc.start.line);
            return COUNTER + '.s(' + (statements.length - 1) + ')';
        };
        var branch = function(node) {
            branches.push(node.loc.start.line);
            return branches.length - 1;
        };

        // A statement of a list gets its counter before it.
        var listed = function(node, depth) {
            var declaration = node.type === 'ExportNamedDeclaration' || node.type === 'ExportDefaultDeclaration'
                ? node.declaration : node;
            // A directive must stay first; functions and classes are declarations, not something that runs.
            if (!declaration || node.directive !== undefined || SKIPPED.indexOf(declaration.type) >= 0
                    || /Function|Class/.test(declaration.type)) {
                return;
            }
            open(node.start, statement(node) + ';', depth);
        };

        // A statement that is the whole body of an if or a loop gets a block of its own.
        var body = function(node, depth) {
            if (node && node.type !== 'BlockStatement' && node.type !== 'EmptyStatement'
                    && node.type !== 'FunctionDeclaration') {
                wrap(node, '{' + statement(node) + ';', '}', depth);
            }
        };

        var decision = function(test, depth) {
            var yes = branch(test);
            var no = branch(test);
            wrap(test, COUNTER + '.t(' + yes + ',' + no + ',(', '))', depth);
        };

        var logical = function(node, depth) {
            [node.left, node.right].forEach(function(side) {
                if (side.type === 'LogicalExpression') {
                    logical(side, depth + 1);
                } else {
                    wrap(side, COUNTER + '.b(' + branch(side) + ',(', '))', depth + 1);
                }
            });
        };

        var walk = function(node, depth, inLogical) {
            var type = node.type;
            if (type === 'Program' || type === 'BlockStatement' || type === 'StaticBlock') {
                node.body.forEach(function(child) {
                    listed(child, depth);
                });
            } else if (type === 'SwitchCase') {
                // After the colon, so that falling through counts the next case too.
                var colon = source.indexOf(':', node.test ? node.test.end : node.start) + 1;
                open(colon, COUNTER + '.a(' + branch(node) + ');', depth);
                node.consequent.forEach(function(child) {
                    listed(child, depth + 1);
                });
            } else if (type === 'IfStatement') {
                decision(node.test, depth);
                body(node.consequent, depth + 1);
                body(node.alternate, depth + 1);
            } else if (type === 'ConditionalExpression') {
                decision(node.test, depth);
            } else if (/^(For|While|DoWhile)/.test(type)) {
                body(node.body, depth + 1);
            } else if (type === 'LogicalExpression' && !inLogical) {
                logical(node, depth);
            } else if (type === 'ArrowFunctionExpression' && node.body.type !== 'BlockStatement') {
                // The parentheses of the source, if any, stay outside of these.
                wrap(node.body, '(' + statement(node.body) + ',(', '))', depth);
            }
            Object.keys(node).forEach(function(key) {
                var value = node[key];
                var inside = type === 'LogicalExpression' && (key === 'left' || key === 'right');
                (Array.isArray(value) ? value : [value]).filter(isNode).forEach(function(child) {
                    walk(child, depth + 1, inside && child.type === 'LogicalExpression');
                });
            });
        };
        walk(ast, 0, false);

        inserts.sort(function(a, b) {
            return a.at - b.at || a.order - b.order || a.depth - b.depth;
        });
        var code = '';
        var at = 0;
        inserts.forEach(function(insert) {
            code += source.slice(at, insert.at) + insert.text;
            at = insert.at;
        });
        return {code: code + source.slice(at), statements: statements, branches: branches};
    };

    return {instrument: instrument, counter: COUNTER};
});
