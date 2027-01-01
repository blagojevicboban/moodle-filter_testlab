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
 * TestLab software testing laboratory filter.
 *
 * @package    filter_testlab
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

namespace filter_testlab;

/**
 * Turns embedded TestLab exercises (data-testlab) into software testing exercises.
 *
 * @package    filter_testlab
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class text_filter extends \core_filters\text_filter {
    /** @var \WeakMap|null Pages where the viewer is already scheduled. */
    private static ?\WeakMap $initialised = null;

    /**
     * Load the TestLab viewer AMD module when the text contains an embedded exercise.
     *
     * @param string $text
     * @param array $options
     * @return string
     */
    public function filter($text, array $options = []) {
        global $PAGE;
        if (!is_string($text) || strpos($text, 'data-testlab') === false) {
            return $text;
        }
        // The viewer shows every exercise of the page, so it is called once however many texts have one.
        self::$initialised ??= new \WeakMap();
        if (!isset(self::$initialised[$PAGE])) {
            self::$initialised[$PAGE] = true;
            $tutor = class_exists('\\local_labtutor\\local\\tutor') ? \local_labtutor\local\tutor::config($PAGE->context) : null;
            $PAGE->requires->js_call_amd('filter_testlab/viewer', 'init', [self::work_settings($PAGE->context), $tutor]);
        }
        return $text;
    }

    /**
     * What the class view and Follow the teacher need: students keep their copies, teachers see the class and broadcast.
     * Added to the page, not to the filtered text, so it is not cached for other users.
     *
     * @param \context $context context of the page
     * @return array
     */
    protected static function work_settings(\context $context): array {
        $work = [
            'contextid' => (int) $context->id,
            'share' => false,
            'view' => false,
            'broadcast' => false,
            'follow' => false,
        ];
        if (isloggedin() && !isguestuser() && $context->get_course_context(false)) {
            $work['share'] = has_capability('filter/testlab:sharework', $context);
            $work['view'] = has_capability('filter/testlab:viewclasswork', $context);
            $work['broadcast'] = has_capability('filter/testlab:broadcast', $context);
            $work['follow'] = !$work['broadcast'];
        }
        return $work;
    }
}
