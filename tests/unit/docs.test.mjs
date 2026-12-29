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
 * Tests of the grading of documents.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {grade} from '../../amd/src/engine/docs.js';
import {validate} from '../../amd/src/schema.js';
import {PRESETS, presetById} from '../../amd/src/presets.js';
import {SOLUTIONS} from '../fixtures/docs-solutions.mjs';

const vectors = JSON.parse(readFileSync(new URL('../fixtures/docs-vectors.json', import.meta.url)));
const reasons = (result) => Object.fromEntries(result.fields.map((field) => [field.id, field.reasons.map((r) => r.code)]));
const find = (name) => vectors.grades.find((one) => one.name === name);

test('the vectors are what the engine gives', () => {
    vectors.grades.forEach(({name, config, response, result}) => {
        assert.deepEqual(grade(config, response), JSON.parse(JSON.stringify(result)), name);
    });
});

test('every document exercise that comes with the plugin has a full solution, and nothing is a full solution', () => {
    const documents = PRESETS.filter((preset) => preset.module === 'document');
    assert.deepEqual(documents.map((preset) => preset.preset), Object.keys(SOLUTIONS));
    documents.forEach((preset) => {
        assert.equal(grade(preset, SOLUTIONS[preset.preset]).fraction, 1, preset.preset);
        assert.equal(grade(preset, {}).fraction, 0, preset.preset);
    });
    assert.equal(grade(presetById('doc-testcase'), {
        title: 'Prijava sa pogrešnom lozinkom',
        precondition: 'Korisnički nalog postoji i korisnik je odjavljen',
        steps: 'Otvori stranicu za prijavu | Prikazuje se forma za prijavu\n'
            + 'Unesi korisničko ime i pogrešnu lozinku | Polja su popunjena\n'
            + 'Pritisni Prijavi se | Prikazuje se poruka o grešci',
        data: 'korisnik ana i pogrešna lozinka',
    }).fraction, 1, 'doc-testcase Serbian Latin');
    assert.equal(grade(presetById('doc-bugreport'), {
        title: 'Dostava se naplaćuje za porudžbinu od tačno 5000',
        steps: 'Dodaj proizvode za 5000 u korpu | Zbir je 5000\n'
            + 'Otvori korpu | Prikazuje se stavka dostave\n'
            + 'Proveri cenu dostave | Prikazuje 300 za porudžbinu od 5000',
        expected: 'Dostava je besplatna za porudžbinu od 5000 ili više',
        actual: 'Naplaćuje se 300 za porudžbinu od tačno 5000',
        type: '0',
        severity: '1',
    }).fraction, 1, 'doc-bugreport Serbian Latin');
});

test('what is wrong with a text', () => {
    assert.deepEqual(reasons(find('text: short and missing').result), {a: ['short', 'missing', 'missing'], b: []});
    assert.deepEqual(find('text: short and missing').result.fields[0].reasons.slice(1), [
        {code: 'missing', group: 1}, {code: 'missing', group: 2}]);
    assert.deepEqual(find('text: forbidden and a group missing').result.fields[0].reasons, [
        {code: 'missing', group: 2}, {code: 'forbidden', word: 'nikad'}]);
    assert.equal(find('text: all right in upper case').result.fraction, 1);
    assert.equal(find('text: counted in code points').result.fields[0].reasons[0].code, 'short');
});

test('what is wrong with steps', () => {
    assert.equal(find('steps: right').result.fraction, 1);
    assert.deepEqual(find('steps: too few').result.fields[0].reasons, [{code: 'count', min: 3, max: 4}]);
    assert.deepEqual(find('steps: format').result.fields[0].reasons.map((r) => [r.code, r.line]),
        [['format', 1], ['format', 2], ['format', 3]]);
    assert.deepEqual(find('steps: vague results').result.fields[0].reasons.map((r) => [r.code, r.line]),
        [['vague', 1], ['vague', 2], ['vague', 3], ['vague', 4]]);
    const duplicates = find('steps: duplicates, blank lines and CRLF').result.fields[0].reasons;
    assert.deepEqual(duplicates.map((r) => [r.code, r.line, r.word]),
        [['duplicate', 2, undefined], ['duplicate', 3, undefined], ['forbidden', undefined, 'maybe']]);
    assert.deepEqual(find('steps: own vague words').result.fields[0].reasons.map((r) => [r.code, r.line]),
        [['vague', 1], ['vague', 2]]);
    assert.equal(find('steps: pipe inside the result').result.fraction, 1);
});

test('numbers and choices', () => {
    assert.equal(find('numbers: all right').result.fraction, 1);
    assert.equal(find('numbers: edge of the tolerance').result.fraction, 1);
    assert.deepEqual(reasons(find('numbers: outside').result), {n: ['wrong'], m: ['wrong'], s: ['wrong']});
    assert.deepEqual(reasons(find('numbers: not numbers').result), {n: ['notnumber'], m: ['notnumber'], s: ['wrong']});
    assert.deepEqual(reasons(find('numbers: too long and an index out of the options').result),
        {n: ['notnumber'], m: [], s: ['wrong']});
});

test('what the format accepts of a document', () => {
    const base = presetById('doc-pyramid');
    const bad = (task) => validate({...base, task}).errors;
    const field = base.task.fields[0];
    assert.deepEqual(bad({kind: 'pyramid', fields: [field]}), []);
    assert.deepEqual(bad({kind: 'pyramid', fields: []}), ['task']);
    assert.deepEqual(bad({kind: 'pyramid', fields: [field, field]}), ['task'], 'the same id twice');
    assert.deepEqual(bad({kind: 'pyramid', fields: [{...field, answer: undefined}]}), ['task']);
    assert.deepEqual(bad({kind: 'pyramid', fields: [{...field, type: 'text'}]}), ['task'], 'a text has no answer');
    assert.deepEqual(bad({kind: 'cards', fields: [field, {...field, id: 'b'}]}), ['task'], 'cards are choices');
    assert.deepEqual(bad({kind: 'test_plan', fields: [field]}), ['task'], 'a plan needs steps');
    assert.deepEqual(bad({kind: 'pyramid', fields: [{...field, id: 'Big'}]}), ['task']);
    assert.deepEqual(bad({kind: 'pyramid', fields: [{...field, options: ['a', 'b']}]}), ['task'], 'a key of another type');
    assert.deepEqual(bad({kind: 'pyramid', fields: [{id: 's', label: 'S', type: 'select', options: ['a', 'b'], answer: 2},
        field]}), ['task']);
    assert.deepEqual(bad({kind: 'pyramid', fields: [field], spec: 'x'.repeat(2001)}), ['task']);
    assert.deepEqual(bad({kind: 'bug_report', fields: [{id: 't', label: 'T', type: 'text', any: [[]]}]}), ['task']);
    assert.deepEqual(bad({kind: 'test_plan', fields: [{id: 's', label: 'S', type: 'steps', min: 5, max: 4}]}), ['task']);
    assert.deepEqual(validate({schema: 'testlab-v1', module: 'document'}).errors, ['task']);
});
