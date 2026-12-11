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
 * The program the CodeLab runner starts (node prog.js): loads the framework, unchanged, from jest.mjs beside it, runs
 * the suite of probe_suite.cjs and writes the report as one line of JSON.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import('./jest.mjs').then(async({createSuite}) => {
    const suite = createSuite();
    require('./probe_suite.cjs')(suite);
    process.stdout.write(JSON.stringify(await suite.run()) + '\n');
});
