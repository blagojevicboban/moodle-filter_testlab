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
 * Model solutions of the document presets.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
export const SOLUTIONS = {
    'doc-testcase': {
        title: 'Login with a wrong password',
        precondition: 'An account exists and the user is signed out',
        steps: 'Open the login page | The login form is shown\nType the user name and a wrong password | The fields are filled\n'
            + 'Press Sign in | The message "Wrong user name or password" is shown and the password field is empty',
        data: 'ana@example.com and a wrong password',
    },
    'doc-bugreport': {
        title: 'Shipping is charged for an order of exactly 5000',
        steps: 'Add items worth 5000 to the cart | The total is 5000\nOpen the cart | The shipping line is shown\n'
            + 'Look at the shipping line | It shows 300 although the order is of 5000',
        expected: 'Shipping is free for an order of 5000 or more',
        actual: 'Shipping of 300 is charged for exactly 5000',
        type: '0',
        severity: '1',
    },
    'doc-pyramid': {unit: '3', integration: '16', ui: '60', total: '79', level: '2', share: '75'},
    'doc-terms': {c1: '0', c2: '1', c3: '2', c4: '1', c5: '2'},
    'doc-strategy': {
        scope: 'Unit tests, API services and web interface of the shop',
        levels: 'Unit | Verify individual functions\nIntegration | Verify API endpoints\nSystem | Verify end-to-end web flows',
        criteria: 'All tests pass with 85% branch coverage and zero critical defects',
        risk: '2',
        owner: '1',
    },
};
