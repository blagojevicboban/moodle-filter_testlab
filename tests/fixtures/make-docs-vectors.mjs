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
 * Writes docs-vectors.json: documents with their responses and the grades both engines must give.
 *
 * Run: node --import ./tests/register.mjs tests/fixtures/make-docs-vectors.mjs
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {writeFileSync} from 'node:fs';
import {grade} from '../../amd/src/engine/docs.js';
import {validate} from '../../amd/src/schema.js';
import {presetById} from '../../amd/src/presets.js';
import {SOLUTIONS} from './docs-solutions.mjs';

const grades = [];
const add = (name, config, response) => {
    const full = {schema: 'testlab-v1', module: 'document', ...config};
    const check = validate(full);
    if (!check.ok) {
        throw new Error(`${name}: ${check.errors.join(', ')}`);
    }
    grades.push({name, config: full, response, result: grade(full, response)});
};
const preset = (id) => presetById(id);

Object.entries(SOLUTIONS).forEach(([id, answer]) => add(`solution of ${id}`, preset(id), answer));
add('nothing answered', preset('doc-testcase'), {});
add('the response is a list', preset('doc-testcase'), []);
add('not text', preset('doc-pyramid'), {unit: 3, integration: [16], ui: null});

const text = {kind: 'bug_report', fields: [
    {id: 'a', label: 'A', type: 'text', min: 5, any: [['Šuma', 'LES'], ['pas']], forbid: ['nikad']},
    {id: 'b', label: 'B', type: 'text'},
]};
add('text: short and missing', {task: text}, {a: ' šum ', b: 'x'});
add('text: forbidden and a group missing', {task: text}, {a: 'ŠUMA koja nikad ne prestaje', b: 'x'});
add('text: all right in upper case', {task: text}, {a: 'Les i PAS', b: '   y \n'});
add('text: Cyrillic is cased too', {task: {kind: 'bug_report', fields: [
    {id: 'a', label: 'A', type: 'text', any: [['ШУМА']]}]}}, {a: 'шума'});
add('text: counted in code points', {task: {kind: 'bug_report', fields: [
    {id: 'a', label: 'A', type: 'text', min: 3}]}}, {a: '😀😀'});

const steps = {kind: 'test_plan', fields: [
    {id: 's', label: 'S', type: 'steps', min: 3, max: 4, any: [['open']], forbid: ['maybe']},
]};
add('steps: right', {task: steps}, {s: 'Open the page | the form is shown\nType a name | it appears in the field\nPress Save | A message is shown'});
add('steps: too few', {task: steps}, {s: 'Open the page | the form is shown'});
add('steps: too many', {task: steps}, {s: Array.from({length: 5}, (v, i) => `Open page ${i} | something else ${i}`).join('\n')});
add('steps: format', {task: steps}, {s: 'Open the page\n | nothing\nab | cd\nOpen the page | shown on screen'});
add('steps: vague results', {task: steps}, {s: 'Open a | works\nOpen b | OK.\nOpen c | As Expected!  \nOpen d | it works'});
add('steps: duplicates, blank lines and CRLF', {task: steps},
    {s: 'Open  the   page | shown\r\n\r\n open the page | shown again\r\nOpen the PAGE | and again\rClick it | maybe'});
add('steps: own vague words', {task: {kind: 'test_plan', fields: [
    {id: 's', label: 'S', type: 'steps', min: 1, vague: ['u redu', 'RADI']}]}}, {s: 'Otvori stranu | radi\nOtvori drugu | U redu'});
add('steps: pipe inside the result', {task: {kind: 'test_plan', fields: [
    {id: 's', label: 'S', type: 'steps', min: 1, max: 1}]}}, {s: 'Type a|b | the pipe is kept'});

const numbers = {kind: 'pyramid', fields: [
    {id: 'n', label: 'N', type: 'number', answer: 10, tolerance: 2},
    {id: 'm', label: 'M', type: 'number', answer: -5},
    {id: 's', label: 'S', type: 'select', options: ['x', 'y', 'z'], answer: 2},
]};
add('numbers: all right', {task: numbers}, {n: '12', m: '-5', s: '2'});
add('numbers: edge of the tolerance', {task: numbers}, {n: '8', m: ' -5 ', s: '2'});
add('numbers: outside', {task: numbers}, {n: '13', m: '5', s: '1'});
add('numbers: not numbers', {task: numbers}, {n: '10.5', m: '1e3', s: 'z'});
add('numbers: too long and an index out of the options', {task: numbers}, {n: '12345678901', m: '-5', s: '7'});
add('select: a leading zero is still the index', {task: numbers}, {n: '10', m: '-5', s: '02'});

writeFileSync(new URL('./docs-vectors.json', import.meta.url), JSON.stringify({grades}, null, 1) + '\n');
process.stdout.write(`${grades.length} grades\n`);
grades.forEach((g) => process.stdout.write(`${g.name}: ${g.result.fraction}\n`));
