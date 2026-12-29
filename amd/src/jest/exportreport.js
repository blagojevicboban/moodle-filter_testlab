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
 * Build and download a standalone HTML test execution report from a TestLab runner outcome.
 *
 * @module     filter_testlab/jest/exportreport
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/**
 * Escape text for safe inclusion in an exported HTML file.
 *
 * @param {string} value
 * @returns {string}
 */
const esc = (value) => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/**
 * Format coverage rows for the HTML report.
 *
 * @param {Array<Object>} coverage
 * @returns {string}
 */
const coverageSection = (coverage) => {
    if (!Array.isArray(coverage) || !coverage.length) {
        return '';
    }
    const pct = (pair) => (pair && pair[1] ? `${Math.floor(pair[0] * 100 / pair[1])}% (${pair[0]}/${pair[1]})` : '100%');
    const rows = coverage.map((c) => `<tr><td><code>${esc(c.file)}</code></td>`
        + `<td>${esc(pct(c.statements))}</td><td>${esc(pct(c.branches))}</td>`
        + `<td>${esc((c.lines || []).join(', ') || '-')}</td></tr>`).join('\n');
    return `<h2>Coverage</h2><table><thead><tr><th>File</th><th>Statements</th><th>Branches</th><th>Uncovered lines</th></tr>`
        + `</thead><tbody>${rows}</tbody></table>`;
};

/**
 * Build a standalone HTML document string from a test outcome.
 *
 * @param {string} title
 * @param {Object} outcome
 * @returns {string}
 */
export const buildHtmlReport = (title, outcome) => {
    const report = outcome && outcome.report ? outcome.report : (outcome || {});
    const tests = Array.isArray(report.tests) ? report.tests : [];
    const passed = report.passed || 0;
    const failed = report.failed || 0;
    const skipped = report.skipped || 0;
    const statusClass = (status) => {
        if (status === 'pass') {
            return 'pass';
        }
        return status === 'skip' ? 'skip' : 'fail';
    };
    const rows = tests.map((t) => {
        const cls = statusClass(t.status);
        const detail = t.message ? esc(t.message) : '';
        return `<tr class="${cls}"><td>${esc(t.status)}</td><td>${esc(t.name)}</td>`
            + `<td>${esc(t.assertions ?? 0)}</td><td><code>${detail}</code></td></tr>`;
    }).join('\n');
    const mutants = outcome && typeof outcome.killed === 'number'
        ? `<p><strong>Mutants killed:</strong> ${esc(outcome.killed)} / ${esc(outcome.needed)}</p>` : '';
    const style = 'body{font-family:system-ui,sans-serif;max-width:960px;margin:24px auto;padding:0 16px;color:#111827}'
        + 'table{width:100%;border-collapse:collapse;margin:12px 0 24px}th,td{border:1px solid #d1d5db;padding:6px 8px;'
        + 'text-align:left;vertical-align:top}th{background:#f3f4f6}.pass td:first-child{color:#065f46;font-weight:700}'
        + '.fail td:first-child{color:#991b1b;font-weight:700}.skip td:first-child{color:#92400e;font-weight:700}'
        + 'code{font-size:12px;white-space:pre-wrap}';
    return [
        '<!doctype html>',
        '<html lang="en"><head><meta charset="utf-8">',
        `<title>${esc(title)} - TestLab Report</title>`,
        `<style>${style}</style></head><body>`,
        `<h1>${esc(title)}</h1>`,
        `<p><strong>Passed:</strong> ${esc(passed)} | <strong>Failed:</strong> ${esc(failed)}`
            + ` | <strong>Skipped:</strong> ${esc(skipped)}</p>`,
        mutants,
        '<table><thead><tr><th>Status</th><th>Test</th><th>Assertions</th><th>Details</th></tr></thead>',
        `<tbody>${rows}</tbody></table>`,
        coverageSection(report.coverage),
        '</body></html>',
    ].join('\n');
};

/**
 * Trigger a browser download of the HTML test report.
 *
 * @param {string} title
 * @param {Object} outcome
 */
export const downloadHtmlReport = (title, outcome) => {
    const html = buildHtmlReport(title, outcome);
    const blob = new Blob([html], {type: 'text/html;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'testlab-report.html';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
};
