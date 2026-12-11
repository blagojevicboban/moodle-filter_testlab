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
$string['cov_branches'] = 'Покривеност грана';
$string['cov_conditions'] = 'Покривеност услова';
$string['cov_defuse'] = 'Парови дефиниција-употреба';
$string['cov_paths'] = 'Покривеност путања';
$string['cov_statements'] = 'Покривеност наредби';
$string['design_actual'] = 'Стварни резултат';
$string['design_addrow'] = 'Додај ред';
$string['design_badexpr'] = 'израз није исправан';
$string['design_bva_extra'] = '{name}: {extra} твојих почетака класа не постоји.';
$string['design_bva_input'] = '{name}: пронађено {found} од {classes} почетака класа, тестирано {used} од {points} граничних вредности.';
$string['design_causes'] = 'Узроци';
$string['design_cfg'] = 'Граф тока контроле';
$string['design_check'] = 'Провери мој дизајн';
$string['design_classes'] = 'Почеци класа за';
$string['design_classeshelp'] = 'Упиши прву вредност сваке класе еквиваленције после прве, одвојене зарезима. Затим напиши тест случајеве са граничним вредностима.';
$string['design_cov_result'] = '{criterion}: {covered} од {total} ({percent}%); за све поене треба {needed}.';
$string['design_cov_summary'] = '{criterion}: {covered} од {total} ({percent}%)';
$string['design_effect_right'] = '{name}: тачно';
$string['design_effect_wrong'] = '{name}: није тачно';
$string['design_effects'] = 'Последице';
$string['design_end'] = 'крај';
$string['design_equivalent'] = 'Измена програма које дају исти резултат на сваком испробаном улазу (еквивалентни мутанти): {count}. Ниједан тест не може да их убије, па се не рачунају.';
$string['design_equivalent_item'] = 'Еквивалентан: {change}';
$string['design_expected'] = 'Очекивани резултат';
$string['design_graph'] = 'Узрочно-последични граф';
$string['design_graphhelp'] = 'Сваку последицу напиши као израз над узроцима са and, or, not и заградама, на пример c1 and not c2.';
$string['design_hidden'] = 'Програм не видиш. Тест случајеве направи на основу спецификације.';
$string['design_killed'] = 'Убијено {killed} од {mutants} мутаната; за све поене треба {needed}.';
$string['design_line_hit'] = 'покривено';
$string['design_line_miss'] = 'није покривено';
$string['design_line_part'] = 'делимично покривено';
$string['design_maxrules'] = 'Рачуна се највише {$a} правила.';
$string['design_maxtests'] = 'Рачуна се највише {$a} тест случајева.';
$string['design_miss_branch_false'] = 'Ред {line}: одлука ниједном није нетачна.';
$string['design_miss_branch_true'] = 'Ред {line}: одлука ниједном није тачна.';
$string['design_miss_condition_false'] = 'Ред {line}: {text} ниједном није нетачно.';
$string['design_miss_condition_true'] = 'Ред {line}: {text} ниједном није тачно.';
$string['design_miss_defuse'] = 'Вредност променљиве {name} постављена у реду {def} не користи се у реду {use}.';
$string['design_miss_path'] = 'Путања која није прођена (ред и исход сваке одлуке): {path}';
$string['design_miss_statement'] = 'Ред {line}: наредба се ниједном не изврши.';
$string['design_missingpair'] = 'Није покривено: {a} = {x} са {b} = {y}';
$string['design_morecoverage'] = 'Још непокривених ставки: {count}.';
$string['design_morepairs'] = 'Није покривено још {count} парова.';
$string['design_morerows'] = 'Редови преко ограничења од {max} се не рачунају.';
$string['design_mutant_constant'] = 'ред {line}: {from} замењено са {to}';
$string['design_mutant_delete'] = 'ред {line}: наредба уклоњена';
$string['design_mutant_killed'] = 'Мутант {n}: убијен';
$string['design_mutant_negate'] = 'ред {line}: услов негиран';
$string['design_mutant_operator'] = 'ред {line}: {from} замењено са {to}';
$string['design_mutant_survived'] = 'Мутант {n}: преживео';
$string['design_mutation_score'] = 'Мутациони резултат: {score}%.';
$string['design_no'] = 'Н';
$string['design_pairs'] = 'Покривено {covered} од {total} парова.';
$string['design_remove'] = 'Уклони';
$string['design_score'] = 'Резултат: {score}%';
$string['design_start'] = 'почетак';
$string['design_status_extra'] = 'преко ограничења';
$string['design_status_invalid'] = 'неисправан улаз';
$string['design_status_ok'] = 'пролази';
$string['design_status_wrong'] = 'разликује се';
$string['design_table_missing'] = 'Ниједно правило не одлучује о комбинацији {row}.';
$string['design_table_right'] = 'Исправно је одлучено {right} од {total} комбинација.';
$string['design_table_wrong'] = 'Погрешне акције за комбинацију {row}.';
$string['design_tests'] = 'Тест случајеви';
$string['design_wrongcase'] = 'Тест случај {n}: резултат програма је {actual}.';
$string['design_wrongtests'] = '{count} тест случајева се не рачуна: очекивани резултат се разликује, улаз није исправан или су преко ограничења.';
$string['design_yes'] = 'Д';
$string['error_config'] = 'Ова TestLab вежба не може да се прочита ({$a}).';
$string['files'] = 'Датотеке';
$string['filtername'] = 'TestLab';
$string['label_killatleast'] = 'Најмање убијених мутаната';
$string['label_maxtests'] = 'Највише тест случајева';
$string['label_mutants'] = 'Мутанти';
$string['load_busy'] = 'Заузете нити';
$string['load_bysecond'] = 'Табела по секунди';
$string['load_chartlatency'] = '95. перцентил по секунди';
$string['load_chartrate'] = 'Успешни одговори по секунди';
$string['load_code'] = 'План као код теста:';
$string['load_duration'] = 'Трајање (s)';
$string['load_endpoint'] = 'Адреса';
$string['load_endpoints'] = 'Резултати по адреси';
$string['load_errors'] = 'Грешке';
$string['load_hint'] = 'Виртуелни корисници шаљу кораке један за другим моделу сервера; време је виртуелно, па је покретање брзо и увек даје исте бројеве. Корисници крећу равномерно током постепеног укључивања. Одбијање (503) је грешка, али његово време није међу временима одзива.';
$string['load_max'] = 'Најспорије';
$string['load_mean'] = 'Просек';
$string['load_p50'] = 'Медијана';
$string['load_p90'] = '90. перцентил';
$string['load_p95'] = '95. перцентил';
$string['load_p99'] = '99. перцентил';
$string['load_queue'] = 'Најдужи ред';
$string['load_rampup'] = 'Постепено укључивање (s)';
$string['load_requests'] = 'Захтеви';
$string['load_run'] = 'Покрени тест оптерећења';
$string['load_second'] = 'Секунда';
$string['load_steps'] = 'Кораци (једна адреса у реду, понавља их сваки корисник)';
$string['load_think'] = 'Време размишљања (ms)';
$string['load_throughput'] = 'Пропусност';
$string['load_title'] = 'Покрени тест оптерећења';
$string['load_users'] = 'Виртуелни корисници';
$string['load_workers'] = 'Заузете нити (просек)';
$string['module_api'] = 'Тестирање веб сервиса';
$string['module_coverage'] = 'Покривеност кода';
$string['module_design'] = 'Дизајн тестова';
$string['module_document'] = 'Документација тестирања';
$string['module_jest'] = 'Јединично тестирање JavaScript-а';
$string['module_load'] = 'Тестирање оптерећења';
$string['module_web'] = 'Тестирање веб апликација';
$string['notyet'] = 'Интерактивна вежба стиже у верзији {$a}.';
$string['pluginname'] = 'TestLab';
$string['preset_api_auth'] = 'Белешке: пријава, улоге и ограничење броја захтева';
$string['preset_api_books'] = 'Библиотека: API за књиге';
$string['preset_api_contract'] = 'Продавница: уговор одговора';
$string['preset_coverage_branches'] = 'Школска оцена: покривеност грана';
$string['preset_coverage_branches_spec'] = 'Изабери највише 4 тест случаја којима свака одлука програма бар једном буде и тачна и нетачна.';
$string['preset_coverage_conditions'] = 'Кредит: покривеност услова';
$string['preset_coverage_conditions_spec'] = 'Изабери највише 4 тест случаја у којима је сваки прост услов и тачан и нетачан. Услов који се не израчунава се не рачуна.';
$string['preset_coverage_defuse'] = 'Штедња: ток података';
$string['preset_coverage_defuse_spec'] = 'Изабери највише 4 тест случаја тако да се свака постављена вредност употреби свуда где је то могуће.';
$string['preset_coverage_paths'] = 'Цена са доставом: покривеност путања';
$string['preset_coverage_paths_spec'] = 'Изабери највише 4 тест случаја који пролазе сваку путању кроз програм.';
$string['preset_design_bva'] = 'Цена карте по узрасту';
$string['preset_design_bva_spec'] = 'Карта је бесплатна за децу млађу од 7 година, 150 за узраст од 7 до 18, 300 од 19 до 64, а 200 од 65 година. Узраст је од 0 до 120. Пронађи класе еквиваленције и тестирај њихове границе.';
$string['preset_design_discount'] = 'Попуст на рачун';
$string['preset_design_discount_spec'] = 'Млађи од 18 година плаћају 90% рачуна. Остали плаћају 85% рачуна од 1000 и више, а испод тога цео рачун. Износи су цели бројеви. Напиши тест случајеве који програм разликују од његових покварених верзија.';
$string['preset_design_find'] = 'Пронађи грешку: цена доставе';
$string['preset_design_find_spec'] = 'Достава је бесплатна за поруџбине од 3000 и више до 10 km. Иначе кошта 200, а сваки километар преко 5 додаје 30. Скривено је неколико покварених верзија програма: твоји тест случајеви треба да их открију.';
$string['preset_design_graph'] = 'Пријава: узрочно-последични граф';
$string['preset_design_graph_spec'] = 'Корисник са закључаним налогом види поруку о закључаном налогу. Корисник чији налог није закључан пријављује се када је корисничко име познато и лозинка тачна, а иначе види поруку о погрешним подацима.';
$string['preset_design_pairwise'] = 'Парови подешавања веб продавнице';
$string['preset_design_pairwise_spec'] = 'Веб продавница мора да ради са сваким уређајем, везом, језиком и начином плаћања. Тестирање свих 36 комбинација је превише: изабери највише 10 тест случајева који користе сваки пар вредности.';
$string['preset_design_table'] = 'Попусти у продавници: табела одлучивања';
$string['preset_design_table_spec'] = 'Члан клуба или купац са купоном добија 10% попуста. Поруџбина од 5000 и више доставља се бесплатно. Члан клуба са поруџбином од 5000 и више добија и поклон. Напиши правила; цртица значи да услов није битан.';
$string['preset_jest_cart'] = 'Корпа за куповину';
$string['preset_jest_mock'] = 'Подсетник уз замењен сервер поште';
$string['preset_load_db'] = 'Каталог: база, индекс и конекције';
$string['preset_load_lock'] = 'Карте: кеш и закључавање које ограничава куповину';
$string['preset_load_shop'] = 'Продавница: нити, ред и граница гужве';
$string['preset_web_login'] = 'Портал: образац за пријаву и заштићена страница';
$string['preset_web_todo'] = 'Задаци: листа, бројач и филтер';
$string['preset_web_wait'] = 'Профил: чекање на споро чување';
$string['privacy:metadata'] = 'TestLab филтер не чува личне податке.';
$string['readonlyfile'] = '(само за читање)';
$string['reason_coverage'] = 'Без бодова: тестови не покривају довољно грана кода.';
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
$string['result_coverage'] = 'Покривеност кода';
$string['result_coverage_branches'] = 'Гране';
$string['result_coverage_file'] = 'Датотека';
$string['result_coverage_lines'] = 'Непокривени редови';
$string['result_coverage_statements'] = 'Наредбе';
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
$string['try_body'] = 'Тело (JSON)';
$string['try_clear'] = 'Нова сесија';
$string['try_headers'] = 'Заглавља (једно по реду, Име: вредност)';
$string['try_hint'] = 'Захтеви сесије шаљу се редом новом сервису, као што би их послао тест. Токен из одговора на пријаву се памти и може се користити у заглављима као {$a}.';
$string['try_method'] = 'Метод';
$string['try_send'] = 'Пошаљи';
$string['try_title'] = 'Испробај захтев';
$string['try_url'] = 'Адреса';
$string['watch'] = 'Покрени поново после сваке измене';
$string['web_act_check'] = 'означи';
$string['web_act_click'] = 'клик';
$string['web_act_fill'] = 'упиши';
$string['web_act_goto'] = 'иди на адресу';
$string['web_act_press'] = 'притисни тастер';
$string['web_act_select'] = 'изабери ставку';
$string['web_act_uncheck'] = 'скини ознаку';
$string['web_action'] = 'Радња';
$string['web_add'] = 'Уради корак';
$string['web_code'] = 'Кораци као тест:';
$string['web_hint'] = 'Ради кораке ручно: сваки се изводи на новој страници, редом, као што би га урадио тест, а после њега се приказује страница. Кораци се записују и као тест који можеш да копираш. За улогу напиши улога: назив, на пример button: Log in.';
$string['web_kind'] = 'Врста локатора';
$string['web_kind_css'] = 'CSS селектор';
$string['web_kind_label'] = 'лабела';
$string['web_kind_placeholder'] = 'текст у пољу';
$string['web_kind_role'] = 'улога';
$string['web_kind_testid'] = 'тест ид';
$string['web_kind_text'] = 'текст';
$string['web_locator'] = 'Локатор';
$string['web_start'] = 'Страница на почетку';
$string['web_title'] = 'Води страницу';
$string['web_undo'] = 'Поништи последњи корак';
$string['web_value'] = 'Вредност';
