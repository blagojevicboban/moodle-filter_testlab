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
 * Runs the grading program as the CodeLab runner does: a plain Node.js process with the input on standard input.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const read = (relative) => readFileSync(path(relative), 'utf8');

export const sources = {
    acorn: read('../../thirdparty/acorn/acorn.js'),
    transform: read('../../runtime/transform.js'),
    build: read('../../runtime/build.js'),
    cover: read('../../runtime/cover.js'),
    jest: read('../../runtime/jest.js'),
    service: read('../../runtime/service.js'),
    web: read('../../runtime/web.js'),
    load: read('../../runtime/load.js'),
};

export const grade = (check, config, files = {}) => JSON.parse(execFileSync(process.execPath, [path('../../runtime/host.js')],
    {input: JSON.stringify({sources, check, config, files}), encoding: 'utf8', maxBuffer: 16 * 1024 * 1024}));

/**
 * The report of one test file over the given source files.
 *
 * @param {string} test the test file
 * @param {Object<string, string>} src
 * @param {object} extra more of the config
 * @returns {object}
 */
export const run = (test, src = {}, extra = {}) => grade('jest_impl',
    {schema: 'testlab-v1', module: 'jest', files: {...src, 'tests/a.test.js': test}, ...extra}).report;
