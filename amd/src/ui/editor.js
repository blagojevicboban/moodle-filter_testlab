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
 * Code editors: CodeMirror 6 (thirdparty/codemirror, MIT) over a textarea. The plain textarea stays in use when the
 * bundle cannot be loaded.
 *
 * @module     filter_testlab/ui/editor
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

let loading = null;

/**
 * The CodeMirror bundle, loaded once by RequireJS (anonymous define at its end).
 *
 * @returns {Promise<Object>} the bundle API, with createEditor()
 */
const loadCodeMirror = () => {
    if (!loading) {
        const url = `${M.cfg.wwwroot}/filter/testlab/thirdparty/codemirror/codemirror.js`;
        loading = new Promise((resolve, reject) => {
            window.require([url], resolve, (error) => {
                loading = null;
                reject(error);
            });
        });
    }
    return loading;
};

/**
 * An editor over one textarea.
 *
 * @param {HTMLTextAreaElement} area
 * @param {Object} options
 * @param {string} options.label accessible name
 * @param {Function} options.onChange called after every edit
 * @returns {{getValue: Function, setValue: Function}}
 */
export const createEditor = (area, {label, onChange}) => {
    let cm = null;
    const onInput = () => onChange();
    area.addEventListener('input', onInput);
    loadCodeMirror().then((bundle) => {
        const host = document.createElement('div');
        host.className = 'filter-testlab-cm';
        area.insertAdjacentElement('afterend', host);
        cm = bundle.createEditor({
            parent: host,
            doc: area.value,
            language: 'js',
            readOnly: area.readOnly,
            label,
            onChange: (text) => {
                area.value = text;
                onChange();
            },
        });
        area.hidden = true;
        area.removeEventListener('input', onInput);
        return true;
    }).catch(() => false);
    return {
        getValue: () => (cm ? cm.getValue() : area.value),
        setValue: (text) => {
            area.value = text;
            if (cm) {
                cm.setValue(text);
            }
        },
    };
};
