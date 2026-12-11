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
 * The framework file runs unchanged in a plain Node.js process, as it will on the CodeLab runner: no loader hooks, no
 * other files of the plugin.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {copyFileSync, mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));

test('the trial suite on its own', () => {
    const source = readFileSync(path('../../amd/src/engine/jest.js'), 'utf8');
    assert.doesNotMatch(source, /^\s*import\b|\b(window|document)\./m);
    const dir = mkdtempSync(join(tmpdir(), 'testlab-'));
    try {
        copyFileSync(path('../../amd/src/engine/jest.js'), join(dir, 'jest.mjs'));
        copyFileSync(path('../fixtures/probe_suite.cjs'), join(dir, 'probe_suite.cjs'));
        copyFileSync(path('../fixtures/probe-prog.js'), join(dir, 'prog.js'));
        const output = execFileSync(process.execPath, ['prog.js'], {cwd: dir, encoding: 'utf8'});
        assert.deepEqual(JSON.parse(output), JSON.parse(readFileSync(path('../fixtures/probe-report.json'), 'utf8')));
    } finally {
        rmSync(dir, {recursive: true});
    }
});
