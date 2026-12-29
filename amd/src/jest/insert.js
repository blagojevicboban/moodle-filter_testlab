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
 * Put generated test code into the file of the student.
 *
 * @module     filter_testlab/jest/insert
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** An import line of the generated code: a default name or a list in braces, and the module. */
const IMPORT = /^import (?:(\w+)|\{([^}]*)\}) from ('[^']+');$/;

/**
 * Whether the code already imports a name.
 *
 * @param {string} code
 * @param {string} name
 * @returns {boolean}
 */
const imports = (code, name) => [...code.matchAll(/^[ \t]*import\s+([^'"]*?)\s+from\s*['"]/gm)]
    .some((found) => new RegExp(`(^|[^\\w$])${name}\\s*(,|\\}|$)`).test(found[1]));

/**
 * The code with the snippet at its end. Imports of the snippet go to the top, and only the names that are not imported
 * yet: a name declared twice would make the whole file a syntax error.
 *
 * @param {string} code the file of the student
 * @param {string} snippet generated code that starts with its imports
 * @returns {string}
 */
export const insertSnippet = (code, snippet) => {
    const body = [];
    const missing = [];
    snippet.split('\n').forEach((line) => {
        const found = IMPORT.exec(line);
        if (!found) {
            body.push(line);
            return;
        }
        const [, name, list, from] = found;
        if (name) {
            if (!imports(code, name)) {
                missing.push(line);
            }
            return;
        }
        const names = list.split(',').map((one) => one.trim()).filter((one) => one && !imports(code, one));
        if (names.length) {
            missing.push(`import {${names.join(', ')}} from ${from};`);
        }
    });
    const rest = code.trim() === '' ? '' : `${code.trimEnd()}\n\n`;
    const head = missing.length ? `${missing.join('\n')}\n${rest ? '' : '\n'}` : '';
    return `${head}${rest}${body.join('\n').trim()}\n`;
};
