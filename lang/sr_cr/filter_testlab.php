<?php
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
 * Language strings for filter_testlab, language 'sr_cr'.
 *
 * @package    filter_testlab
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

$string['check'] = 'Провери на мутантима';
$string['error_config'] = 'Ова TestLab вежба не може да се прочита ({$a}).';
$string['files'] = 'Датотеке';
$string['filtername'] = 'TestLab';
$string['label_killatleast'] = 'Најмање убијених мутаната';
$string['label_maxtests'] = 'Највише тест случајева';
$string['label_mutants'] = 'Мутанти';
$string['module_api'] = 'Тестирање веб сервиса';
$string['module_coverage'] = 'Покривеност кода';
$string['module_design'] = 'Дизајн тестова';
$string['module_document'] = 'Документација тестирања';
$string['module_jest'] = 'Јединично тестирање JavaScript-а';
$string['module_load'] = 'Тестирање оптерећења';
$string['module_web'] = 'Тестирање веб апликација';
$string['notyet'] = 'Интерактивна вежба стиже у верзији {$a}.';
$string['pluginname'] = 'TestLab';
$string['preset_design_discount'] = 'Попуст на рачун';
$string['preset_jest_cart'] = 'Корпа за куповину';
$string['preset_jest_mock'] = 'Подсетник уз замењен сервер поште';
$string['privacy:metadata'] = 'TestLab филтер не чува личне податке.';
$string['readonlyfile'] = '(само за читање)';
$string['reason_equivalent'] = 'Без бодова: неки тест пада на другој исправној имплементацији. Тестирај шта код ради, а не како је написан.';
$string['reason_error'] = 'Без бодова: нека датотека није могла да се покрене.';
$string['reason_failing'] = 'Без бодова: сваки тест мора да прође на исправном коду.';
$string['reason_noassert'] = 'Без бодова: сваки тест мора нешто да провери помоћу expect().';
$string['reason_notests'] = 'Без бодова: нема ниједног теста.';
$string['reason_only'] = 'Без бодова: test.only и describe.only нису дозвољени.';
$string['reason_setup'] = 'Задатак није исправно подешен: јави наставнику.';
$string['reason_skip'] = 'Без бодова: прескочени тестови нису дозвољени.';
$string['reason_timeout'] = 'Без бодова: тестови се на исправном коду нису завршили на време.';
$string['reset'] = 'Врати на почетак';
$string['result_errors'] = 'Датотеке које нису могле да се покрену';
$string['result_expected'] = 'Очекивано';
$string['result_failed'] = 'пао';
$string['result_killed'] = 'Убијено мутаната: {killed} од {mutants}; за пун број бодова потребно је {needed}.';
$string['result_logs'] = 'Конзола';
$string['result_mutant_killed'] = 'Мутант {n}: убијен';
$string['result_mutant_survived'] = 'Мутант {n}: преживео';
$string['result_noassertion'] = '(ништа не проверава)';
$string['result_passed'] = 'прошао';
$string['result_received'] = 'Добијено';
$string['result_skipped'] = 'прескочен';
$string['result_summary'] = 'Прошло: {passed}, пало: {failed}, прескочено: {skipped}';
$string['result_timeout'] = 'Тестови се нису завршили на време. Постоји ли бесконачна петља?';
$string['run'] = 'Покрени тестове';
$string['section_inputs'] = 'Улази';
$string['section_program'] = 'Програм који се тестира';
$string['section_task'] = 'Задатак';
$string['watch'] = 'Покрени поново после сваке измене';
