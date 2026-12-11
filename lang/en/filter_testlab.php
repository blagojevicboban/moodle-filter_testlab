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
 * Language strings for filter_testlab, language 'en'.
 *
 * @package    filter_testlab
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

$string['check'] = 'Check against mutants';
$string['cov_branches'] = 'Branch coverage';
$string['cov_conditions'] = 'Condition coverage';
$string['cov_defuse'] = 'Definition-use pairs';
$string['cov_paths'] = 'Path coverage';
$string['cov_statements'] = 'Statement coverage';
$string['design_actual'] = 'Actual result';
$string['design_addrow'] = 'Add a row';
$string['design_badexpr'] = 'not a valid expression';
$string['design_bva_extra'] = '{name}: {extra} of your class starts are not real.';
$string['design_bva_input'] = '{name}: {found} of {classes} class starts found, {used} of {points} boundary values tested.';
$string['design_causes'] = 'Causes';
$string['design_cfg'] = 'Control flow graph';
$string['design_check'] = 'Check my design';
$string['design_classes'] = 'Class starts of';
$string['design_classeshelp'] = 'Write the first value of every equivalence class after the first one, separated by commas. Then write test cases that use the boundary values.';
$string['design_cov_result'] = '{criterion}: {covered} of {total} ({percent}%); {needed} are needed for the full mark.';
$string['design_cov_summary'] = '{criterion}: {covered} of {total} ({percent}%)';
$string['design_effect_right'] = '{name}: correct';
$string['design_effect_wrong'] = '{name}: not correct';
$string['design_effects'] = 'Effects';
$string['design_end'] = 'end';
$string['design_equivalent'] = '{count} changes of the program give the same result on every input tried (equivalent mutants). No test can kill them, so they are not counted.';
$string['design_equivalent_item'] = 'Equivalent: {change}';
$string['design_expected'] = 'Expected result';
$string['design_graph'] = 'Cause-effect graph';
$string['design_graphhelp'] = 'Write every effect as an expression over the causes with and, or, not and parentheses, for example c1 and not c2.';
$string['design_hidden'] = 'You cannot see the program. Design the test cases from the specification.';
$string['design_killed'] = 'Killed {killed} of {mutants} mutants; {needed} are needed for the full mark.';
$string['design_line_hit'] = 'covered';
$string['design_line_miss'] = 'not covered';
$string['design_line_part'] = 'partly covered';
$string['design_maxrules'] = 'At most {$a} rules count.';
$string['design_maxtests'] = 'At most {$a} test cases count.';
$string['design_miss_branch_false'] = 'Line {line}: the decision is never false.';
$string['design_miss_branch_true'] = 'Line {line}: the decision is never true.';
$string['design_miss_condition_false'] = 'Line {line}: {text} is never false.';
$string['design_miss_condition_true'] = 'Line {line}: {text} is never true.';
$string['design_miss_defuse'] = 'The value of {name} set on line {def} is not used on line {use}.';
$string['design_miss_path'] = 'Path not taken (line and outcome of every decision): {path}';
$string['design_miss_statement'] = 'Line {line}: the statement is never run.';
$string['design_missingpair'] = 'Not covered: {a} = {x} with {b} = {y}';
$string['design_morecoverage'] = '{count} more are not covered.';
$string['design_morepairs'] = '{count} more pairs are not covered.';
$string['design_morerows'] = 'Rows over the limit of {max} are not counted.';
$string['design_mutant_constant'] = 'line {line}: {from} replaced by {to}';
$string['design_mutant_delete'] = 'line {line}: statement removed';
$string['design_mutant_killed'] = 'Mutant {n}: killed';
$string['design_mutant_negate'] = 'line {line}: condition negated';
$string['design_mutant_operator'] = 'line {line}: {from} replaced by {to}';
$string['design_mutant_survived'] = 'Mutant {n}: survived';
$string['design_mutation_score'] = 'Mutation score: {score}%.';
$string['design_no'] = 'N';
$string['design_pairs'] = '{covered} of {total} pairs are covered.';
$string['design_remove'] = 'Remove';
$string['design_score'] = 'Score: {score}%';
$string['design_start'] = 'start';
$string['design_status_extra'] = 'over the limit';
$string['design_status_invalid'] = 'invalid input';
$string['design_status_ok'] = 'passes';
$string['design_status_wrong'] = 'differs';
$string['design_table_missing'] = 'No rule decides the combination {row}.';
$string['design_table_right'] = '{right} of {total} combinations are decided correctly.';
$string['design_table_wrong'] = 'Wrong actions for the combination {row}.';
$string['design_tests'] = 'Test cases';
$string['design_wrongcase'] = 'Test case {n}: the result of the program is {actual}.';
$string['design_wrongtests'] = '{count} test cases do not count: the expected result differs, the input is not valid or they are over the limit.';
$string['design_yes'] = 'Y';
$string['error_config'] = 'This TestLab exercise could not be read ({$a}).';
$string['files'] = 'Files';
$string['filtername'] = 'TestLab';
$string['label_killatleast'] = 'Mutants to kill, at least';
$string['label_maxtests'] = 'Test cases, at most';
$string['label_mutants'] = 'Mutants';
$string['load_busy'] = 'Workers busy';
$string['load_bysecond'] = 'Table by second';
$string['load_chartlatency'] = '95th percentile by second';
$string['load_chartrate'] = 'Successful responses by second';
$string['load_code'] = 'The plan as the code of a test:';
$string['load_duration'] = 'Duration (s)';
$string['load_endpoint'] = 'Address';
$string['load_endpoints'] = 'Results by address';
$string['load_errors'] = 'Errors';
$string['load_hint'] = 'Virtual users send the steps one after another to the model of the server; time is virtual, so the run is quick and gives the same numbers every time. Users start evenly during the ramp-up. A refusal (503) counts as an error, but its time is not in the response times.';
$string['load_max'] = 'Slowest';
$string['load_mean'] = 'Mean';
$string['load_p50'] = 'Median';
$string['load_p90'] = '90th percentile';
$string['load_p95'] = '95th percentile';
$string['load_p99'] = '99th percentile';
$string['load_queue'] = 'Longest queue';
$string['load_rampup'] = 'Ramp-up (s)';
$string['load_requests'] = 'Requests';
$string['load_run'] = 'Run the load test';
$string['load_second'] = 'Second';
$string['load_steps'] = 'Steps (one address per line, repeated by every user)';
$string['load_think'] = 'Think time (ms)';
$string['load_throughput'] = 'Throughput';
$string['load_title'] = 'Run a load test';
$string['load_users'] = 'Virtual users';
$string['load_workers'] = 'Workers busy (mean)';
$string['module_api'] = 'Web service testing';
$string['module_coverage'] = 'Code coverage';
$string['module_design'] = 'Test design';
$string['module_document'] = 'Test documents';
$string['module_jest'] = 'JavaScript unit testing';
$string['module_load'] = 'Load testing';
$string['module_web'] = 'Web application testing';
$string['notyet'] = 'The interactive exercise comes in version {$a}.';
$string['pluginname'] = 'TestLab';
$string['preset_api_auth'] = 'Notes: signing in, roles and rate limit';
$string['preset_api_books'] = 'Library: books API';
$string['preset_api_contract'] = 'Shop: contract of the responses';
$string['preset_coverage_branches'] = 'School mark: branch coverage';
$string['preset_coverage_branches_spec'] = 'Choose at most 4 test cases that take every decision of the program both ways.';
$string['preset_coverage_conditions'] = 'Loan: condition coverage';
$string['preset_coverage_conditions_spec'] = 'Choose at most 4 test cases in which every simple condition is both true and false. A condition that is not evaluated does not count.';
$string['preset_coverage_defuse'] = 'Saving: data flow';
$string['preset_coverage_defuse_spec'] = 'Choose at most 4 test cases so that every value that is set is also used wherever it can be.';
$string['preset_coverage_paths'] = 'Price with delivery: path coverage';
$string['preset_coverage_paths_spec'] = 'Choose at most 4 test cases that follow every path through the program.';
$string['preset_design_bva'] = 'Ticket price by age';
$string['preset_design_bva_spec'] = 'A ticket is free for children under 7, 150 for ages 7 to 18, 300 for ages 19 to 64 and 200 from 65 on. The age is from 0 to 120. Find the equivalence classes and test their boundaries.';
$string['preset_design_discount'] = 'Discount on a bill';
$string['preset_design_discount_spec'] = 'Customers under 18 pay 90% of the bill. Others pay 85% of a bill of 1000 or more, and the whole bill below that. Amounts are whole numbers. Write test cases that tell the program apart from broken versions of it.';
$string['preset_design_find'] = 'Find the bug: delivery fee';
$string['preset_design_find_spec'] = 'Delivery is free for orders of 3000 or more within 10 km. Otherwise it costs 200, and every kilometre over 5 adds 30. Some broken versions of the program are hidden: your test cases must catch them.';
$string['preset_design_graph'] = 'Signing in: cause-effect graph';
$string['preset_design_graph_spec'] = 'A user with a locked account sees the locked message. A user whose account is not locked is signed in when the user name is known and the password is correct, and otherwise sees the wrong data message.';
$string['preset_design_pairwise'] = 'Pairs of settings of a web shop';
$string['preset_design_pairwise_spec'] = 'A web shop must work with every device, connection, language and way of payment. Testing all 36 combinations is too much: choose at most 10 test cases that use every pair of values.';
$string['preset_design_table'] = 'Discounts of a shop: decision table';
$string['preset_design_table_spec'] = 'A club member or a customer with a coupon gets a 10% discount. An order of 5000 or more is delivered free. A club member with an order of 5000 or more also gets a gift. Write the rules; a dash means that the condition does not matter.';
$string['preset_jest_cart'] = 'Shopping cart';
$string['preset_jest_mock'] = 'Reminder with a mocked mail server';
$string['preset_load_db'] = 'Catalogue: database, index and connections';
$string['preset_load_lock'] = 'Tickets: cache and a lock that limits buying';
$string['preset_load_shop'] = 'Shop: workers, queue and the limit of the crowd';
$string['preset_web_login'] = 'Portal: login form and guarded page';
$string['preset_web_todo'] = 'Tasks: list, counter and filter';
$string['preset_web_wait'] = 'Profile: waiting for a slow save';
$string['privacy:metadata'] = 'The TestLab filter does not store any personal data.';
$string['readonlyfile'] = '(read only)';
$string['reason_coverage'] = 'No mark: the tests do not cover enough branches of the code.';
$string['reason_equivalent'] = 'No mark: a test fails on another correct implementation. Test what the code does, not how it is written.';
$string['reason_error'] = 'No mark: a file could not run.';
$string['reason_failing'] = 'No mark: every test must pass on the correct code.';
$string['reason_noassert'] = 'No mark: every test must check something with expect().';
$string['reason_notests'] = 'No mark: there is no test.';
$string['reason_only'] = 'No mark: test.only and describe.only are not allowed.';
$string['reason_setup'] = 'The exercise is not set up correctly: tell your teacher.';
$string['reason_skip'] = 'No mark: skipped tests are not allowed.';
$string['reason_timeout'] = 'No mark: the tests did not finish in time on the correct code.';
$string['reset'] = 'Reset';
$string['result_coverage'] = 'Coverage of the code';
$string['result_coverage_branches'] = 'Branches';
$string['result_coverage_file'] = 'File';
$string['result_coverage_lines'] = 'Lines not covered';
$string['result_coverage_statements'] = 'Statements';
$string['result_errors'] = 'Files that could not run';
$string['result_expected'] = 'Expected';
$string['result_failed'] = 'failed';
$string['result_killed'] = 'Killed {killed} of {mutants} mutants; {needed} are needed for the full mark.';
$string['result_logs'] = 'Console';
$string['result_mutant_killed'] = 'Mutant {n}: killed';
$string['result_mutant_survived'] = 'Mutant {n}: survived';
$string['result_noassertion'] = '(checks nothing)';
$string['result_passed'] = 'passed';
$string['result_received'] = 'Received';
$string['result_skipped'] = 'skipped';
$string['result_summary'] = '{passed} passed, {failed} failed, {skipped} skipped';
$string['result_timeout'] = 'The tests did not finish in time. Is there an endless loop?';
$string['run'] = 'Run tests';
$string['section_inputs'] = 'Inputs';
$string['section_program'] = 'Program under test';
$string['section_task'] = 'Task';
$string['try_body'] = 'Body (JSON)';
$string['try_clear'] = 'New session';
$string['try_headers'] = 'Headers (one per line, Name: value)';
$string['try_hint'] = 'The requests of a session are sent in order to a fresh service, as a test would send them. A token in the answer to a login is kept and can be used in headers as {$a}.';
$string['try_method'] = 'Method';
$string['try_send'] = 'Send';
$string['try_title'] = 'Try a request';
$string['try_url'] = 'Address';
$string['watch'] = 'Run again after every change';
$string['web_act_check'] = 'check';
$string['web_act_click'] = 'click';
$string['web_act_fill'] = 'fill';
$string['web_act_goto'] = 'go to an address';
$string['web_act_press'] = 'press a key';
$string['web_act_select'] = 'select an option';
$string['web_act_uncheck'] = 'uncheck';
$string['web_action'] = 'Action';
$string['web_add'] = 'Do the step';
$string['web_code'] = 'The steps as a test:';
$string['web_hint'] = 'Do the steps by hand: each one is done on a fresh page, in order, as a test would do it, and the page is shown after it. The steps are also written as a test that you can copy. For a role write role: name, for example button: Log in.';
$string['web_kind'] = 'Kind of locator';
$string['web_kind_css'] = 'CSS selector';
$string['web_kind_label'] = 'label';
$string['web_kind_placeholder'] = 'placeholder';
$string['web_kind_role'] = 'role';
$string['web_kind_testid'] = 'test id';
$string['web_kind_text'] = 'text';
$string['web_locator'] = 'Locator';
$string['web_start'] = 'The page at the start';
$string['web_title'] = 'Drive the page';
$string['web_undo'] = 'Undo the last step';
$string['web_value'] = 'Value';
