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
 * Tests of the TestLab filter.
 *
 * @package    filter_testlab
 * @category   test
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

namespace filter_testlab;

/**
 * Tests of the TestLab filter.
 *
 * @covers \filter_testlab\text_filter
 */
final class text_filter_test extends \advanced_testcase {
    /**
     * Text without an exercise is returned unchanged.
     */
    public function test_plain_text_unchanged(): void {
        $this->resetAfterTest();
        $filter = new text_filter(\context_system::instance(), []);
        $this->assertSame('<p>Hello</p>', $filter->filter('<p>Hello</p>'));
    }

    /**
     * An exercise is kept as it is: the viewer module builds it in the browser.
     */
    public function test_embed_is_kept(): void {
        $this->resetAfterTest();
        $filter = new text_filter(\context_system::instance(), []);
        $html = '<div class="testlab-embed" data-testlab="1" data-preset="design-discount"></div>';
        $this->assertSame($html, $filter->filter($html));
    }

    /**
     * The viewer is called once for a page, with the context of the page, however many texts have an exercise.
     */
    public function test_viewer_is_called_once(): void {
        global $PAGE;
        $this->resetAfterTest();
        $course = $this->getDataGenerator()->create_course();
        $context = \context_course::instance($course->id);
        $PAGE = new \moodle_page();
        $PAGE->set_url('/course/view.php', ['id' => $course->id]);
        $PAGE->set_context($context);
        $html = '<div class="testlab-embed" data-testlab="1" data-preset="design-discount"></div>';
        (new text_filter(\context_system::instance(), []))->filter($html);
        (new text_filter($context, []))->filter($html);
        $end = $PAGE->requires->get_end_code();
        $this->assertSame(1, substr_count($end, "require(['filter_testlab/viewer']"));
        $this->assertStringContainsString('"contextid":' . $context->id, $end);
    }
}
