import { test } from "node:test";
import assert from "node:assert/strict";
import { mapCanvasCourses, mapCanvasPlanner } from "../src/lib/providers/canvas";
import { classroomDue, mapClassroomCourse } from "../src/lib/providers/classroom";
import { icalToAssignments, parseIcal, splitCourse } from "../src/lib/providers/ical";
import { mapAeriesRows } from "../src/lib/providers/aeries";
import { assertPublicHttpsUrl, normalizeBaseUrl } from "../src/lib/safe-url";

const now = new Date("2026-12-09T12:00:00Z");

test("canvas courses use the reported score", () => {
  const [c] = mapCanvasCourses("https://s.instructure.com", [
    { id: 5, name: "Chemistry", enrollments: [{ type: "student", computed_current_score: 91.2, computed_current_grade: null }], teachers: [{ display_name: "Dr. Ray" }] },
  ]);
  assert.equal(c.percent, 91.2);
  assert.equal(c.letter, "A-");
  assert.equal(c.teacher, "Dr. Ray");
  assert.equal(c.url, "https://s.instructure.com/courses/5/grades");
});

test("canvas planner maps submission state and skips non-assignments", () => {
  const items = mapCanvasPlanner("https://s.instructure.com", [
    { plannable_id: 1, plannable_type: "assignment", context_name: "Chem", html_url: "/courses/5/assignments/1", plannable: { title: "Lab", due_at: "2026-12-01T00:00:00Z" }, submissions: { missing: true } },
    { plannable_id: 2, plannable_type: "quiz", context_name: "Chem", plannable: { title: "Quiz", due_at: "2026-12-12T00:00:00Z" }, submissions: false },
    { plannable_id: 3, plannable_type: "announcement", plannable: { title: "Hi" } },
    { plannable_id: 4, plannable_type: "assignment", plannable: { title: "Excused", due_at: "2026-12-01T00:00:00Z" }, submissions: { excused: true } },
  ], now);
  assert.equal(items.length, 2);
  assert.equal(items[0].status, "missing");
  assert.equal(items[0].url, "https://s.instructure.com/courses/5/assignments/1");
  assert.equal(items[1].status, "upcoming");
});

test("classroom estimates grade from returned work", () => {
  const { course, assignments } = mapClassroomCourse(
    { id: "c1", name: "English" },
    [
      { id: "w1", title: "Essay", maxPoints: 100, dueDate: { year: 2026, month: 12, day: 1 } },
      { id: "w2", title: "Reading", maxPoints: 10, dueDate: { year: 2026, month: 12, day: 20 } },
      { id: "w3", title: "Poem", maxPoints: 20, dueDate: { year: 2026, month: 11, day: 20 } },
    ],
    [
      { courseWorkId: "w1", state: "RETURNED", assignedGrade: 88 },
      { courseWorkId: "w3", state: "CREATED" },
    ],
    now,
  );
  assert.equal(course.percent, 88);
  assert.equal(course.estimated, true);
  assert.deepEqual(assignments.map((a) => a.status), ["graded", "upcoming", "missing"]);
  assert.equal(classroomDue({ id: "x", title: "", dueDate: { year: 2026, month: 1, day: 2 }, dueTime: { hours: 7 } }), "2026-01-02T07:00:00.000Z");
});

test("ical parsing handles folding, escapes and course brackets", () => {
  const ics = [
    "BEGIN:VCALENDAR",
    "BEGIN:VEVENT",
    "UID:abc",
    "SUMMARY:Essay draft\\, part 1 [English ",
    " 10]",
    "DTSTART:20261212T235900Z",
    "URL:https://lms.example.com/a/1",
    "END:VEVENT",
    "BEGIN:VEVENT",
    "SUMMARY:Old thing",
    "DTSTART;VALUE=DATE:20260101",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const events = parseIcal(ics);
  assert.equal(events.length, 2);
  assert.equal(events[0].summary, "Essay draft, part 1 [English 10]");
  const list = icalToAssignments("Schoology", events, now);
  assert.equal(list.length, 1); // old event is outside the window
  assert.equal(list[0].courseName, "English 10");
  assert.equal(list[0].title, "Essay draft, part 1");
  assert.equal(list[0].status, "upcoming");
  assert.deepEqual(splitCourse("No brackets", "Feed"), { title: "No brackets", course: "Feed" });
});

test("aeries mapping tolerates different field names", () => {
  const courses = mapAeriesRows([
    { CourseTitle: "Algebra II", Period: 2, Mark: "B+", TeacherName: "Kim" },
    { CourseName: "History", Percent: "94.1" },
    { Nothing: true },
  ]);
  assert.equal(courses.length, 2);
  assert.equal(courses[0].name, "Algebra II (P2)");
  assert.equal(courses[0].letter, "B+");
  assert.equal(courses[1].percent, 94.1);
  assert.equal(courses[1].letter, "A");
});

test("safe-url blocks internal targets", () => {
  assert.equal(normalizeBaseUrl("myschool.instructure.com/courses"), "https://myschool.instructure.com");
  assert.equal(assertPublicHttpsUrl("webcal://cal.example.com/feed.ics").protocol, "https:");
  for (const bad of ["http://example.com", "https://localhost/x", "https://127.0.0.1", "https://[::1]/", "https://10.0.0.1", "https://intranet", "https://u:p@example.com"]) {
    assert.throws(() => assertPublicHttpsUrl(bad), bad);
  }
});
