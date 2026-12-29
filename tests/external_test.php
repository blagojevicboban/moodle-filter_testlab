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

namespace filter_testlab;

use context_course;
use filter_testlab\external\get_class_work;
use filter_testlab\external\get_my_work;
use filter_testlab\external\live;
use filter_testlab\external\save_work;
use filter_testlab\task\cleanup_work;

/**
 * Unit tests for filter_testlab external web services, observer and cleanup task.
 *
 * @package    filter_testlab
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \filter_testlab\external\save_work
 * @covers     \filter_testlab\external\get_my_work
 * @covers     \filter_testlab\external\get_class_work
 * @covers     \filter_testlab\external\live
 * @covers     \filter_testlab\task\cleanup_work
 * @covers     \filter_testlab\observer
 */
final class external_test extends \advanced_testcase {
    /**
     * Students can save, retrieve and clear their work; teachers see it in class view.
     */
    public function test_save_get_and_class_work(): void {
        $this->resetAfterTest();
        $course = $this->getDataGenerator()->create_course();
        $context = context_course::instance($course->id);
        $student = $this->getDataGenerator()->create_and_enrol($course, 'student');
        $teacher = $this->getDataGenerator()->create_and_enrol($course, 'editingteacher');

        $payload = json_encode(['schema' => 'testlab-v1', 'nodes' => [], 'wires' => []]);

        $this->setUser($student);
        $saved = save_work::execute($context->id, 'p01_basic_gates', $payload);
        $this->assertTrue($saved['saved']);

        $mine = get_my_work::execute($context->id, 'p01_basic_gates');
        $this->assertSame($payload, $mine['state']);
        $this->assertGreaterThan(0, $mine['timemodified']);

        $this->setUser($teacher);
        $class = get_class_work::execute($context->id, 'p01_basic_gates');
        $this->assertCount(1, $class['copies']);
        $this->assertSame((int) $student->id, (int) $class['copies'][0]['userid']);

        // The answer has the shape the web service promises, with the students who have not started.
        $other = $this->getDataGenerator()->create_and_enrol($course, 'student');
        $class = \core_external\external_api::clean_returnvalue(
            get_class_work::execute_returns(),
            get_class_work::execute($context->id, 'p01_basic_gates')
        );
        $this->assertSame([(int) $other->id], array_column($class['notstarted'], 'userid'));

        // Clearing the state removes the student's copy.
        $this->setUser($student);
        $cleared = save_work::execute($context->id, 'p01_basic_gates', '');
        $this->assertFalse($cleared['saved']);
        $this->assertSame('', get_my_work::execute($context->id, 'p01_basic_gates')['state']);
    }

    /**
     * With separate groups a teacher sees only the students of their own groups.
     */
    public function test_class_work_separate_groups(): void {
        $this->resetAfterTest();
        $generator = $this->getDataGenerator();
        $course = $generator->create_course(['groupmode' => SEPARATEGROUPS]);
        $context = context_course::instance($course->id);
        $teacher = $generator->create_and_enrol($course, 'teacher');
        $mine = $generator->create_and_enrol($course, 'student');
        $other = $generator->create_and_enrol($course, 'student');
        $this->setUser($teacher);
        $this->assertSame(['copies' => [], 'notstarted' => []], get_class_work::execute($context->id, 'x'));
        $group = $generator->create_group(['courseid' => $course->id]);
        groups_add_member($group->id, $teacher->id);
        groups_add_member($group->id, $mine->id);
        foreach ([$mine, $other] as $student) {
            $this->setUser($student);
            save_work::execute($context->id, 'x', '{"tests":[]}');
        }
        $this->setUser($teacher);
        $class = get_class_work::execute($context->id, 'x');
        $this->assertSame([(int) $mine->id], array_column($class['copies'], 'userid'));
    }

    /**
     * Teachers can publish and end a live broadcast; cleanup task removes expired broadcasts and orphan copies.
     */
    public function test_live_broadcast_and_cleanup(): void {
        global $DB;
        $this->resetAfterTest();
        $course = $this->getDataGenerator()->create_course();
        $context = context_course::instance($course->id);
        $teacher = $this->getDataGenerator()->create_and_enrol($course, 'editingteacher');

        $payload = json_encode(['schema' => 'testlab-v1', 'nodes' => [], 'wires' => []]);
        $this->setUser($teacher);
        $pub = live::publish($context->id, 'p01_basic_gates', $payload, '', false);
        $this->assertSame(1, $pub['seq']);

        $ended = live::publish($context->id, 'p01_basic_gates', '', '', true);
        $this->assertSame(0, $ended['seq']);
        $this->assertSame(0, $DB->count_records('filter_testlab_live', ['contextid' => $context->id]));

        // Insert an expired broadcast and an orphan work record (non-existent context id).
        $DB->insert_record('filter_testlab_live', (object) [
            'contextid' => $context->id,
            'workkey' => 'stale',
            'userid' => $teacher->id,
            'state' => $payload,
            'extra' => '',
            'seq' => 1,
            'followminute' => 0,
            'followcount' => 0,
            'followers' => 0,
            'timemodified' => time() - live::ALIVE - 60,
        ]);
        $DB->insert_record('filter_testlab_work', (object) [
            'contextid' => 99999999,
            'workkey' => 'orphan',
            'userid' => $teacher->id,
            'state' => $payload,
            'timemodified' => time(),
        ]);

        (new cleanup_work())->execute();
        $this->assertSame(0, $DB->count_records('filter_testlab_live', ['workkey' => 'stale']));
        $this->assertSame(0, $DB->count_records('filter_testlab_work', ['workkey' => 'orphan']));
    }
}
