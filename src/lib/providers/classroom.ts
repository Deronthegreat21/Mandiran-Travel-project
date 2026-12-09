import { getJson, ProviderError } from "../http";
import { estimatePercent, letterFromPercent, statusFrom } from "../grades";
import type { Assignment, Course, ProviderResult } from "../types";

const API = "https://classroom.googleapis.com/v1";

interface GCourse { id: string; name: string; section?: string; alternateLink?: string }
export interface GCourseWork {
  id: string;
  title: string;
  maxPoints?: number;
  alternateLink?: string;
  dueDate?: { year: number; month: number; day: number };
  dueTime?: { hours?: number; minutes?: number };
}
export interface GSubmission {
  courseWorkId: string;
  state?: "NEW" | "CREATED" | "TURNED_IN" | "RETURNED" | "RECLAIMED_BY_STUDENT";
  late?: boolean;
  assignedGrade?: number;
  alternateLink?: string;
}

export function classroomDue(cw: GCourseWork): string | undefined {
  if (!cw.dueDate) return undefined;
  const { year, month, day } = cw.dueDate;
  const h = cw.dueTime?.hours ?? 23;
  const m = cw.dueTime?.minutes ?? (cw.dueTime ? 0 : 59);
  return new Date(Date.UTC(year, month - 1, day, h, m)).toISOString();
}

export function mapClassroomCourse(
  course: GCourse,
  work: GCourseWork[],
  subs: GSubmission[],
  now = new Date(),
): { course: Course; assignments: Assignment[] } {
  const byWork = new Map(subs.map((s) => [s.courseWorkId, s]));
  const assignments: Assignment[] = work.map((cw) => {
    const s = byWork.get(cw.id);
    const due = classroomDue(cw);
    const graded = s?.state === "RETURNED" && typeof s.assignedGrade === "number";
    const submitted = s?.state === "TURNED_IN" || s?.state === "RETURNED";
    return {
      id: `classroom-${course.id}-${cw.id}`,
      source: "classroom",
      courseName: course.name,
      title: cw.title,
      due,
      status: statusFrom({ due, submitted, graded, late: s?.late, now }),
      score: graded ? s!.assignedGrade : undefined,
      pointsPossible: cw.maxPoints,
      url: s?.alternateLink ?? cw.alternateLink,
    };
  });
  const percent = estimatePercent(assignments);
  return {
    course: {
      id: `classroom-${course.id}`,
      source: "classroom",
      name: course.section ? `${course.name} (${course.section})` : course.name,
      percent,
      letter: letterFromPercent(percent),
      estimated: percent !== undefined,
      url: course.alternateLink,
    },
    assignments,
  };
}

export async function fetchClassroom(accessToken: string): Promise<ProviderResult> {
  const headers = { Authorization: `Bearer ${accessToken}` };
  let courses: GCourse[] = [];
  try {
    const res = await getJson<{ courses?: GCourse[] }>(
      `${API}/courses?studentId=me&courseStates=ACTIVE&pageSize=50`,
      headers,
    );
    courses = res.courses ?? [];
  } catch (e) {
    if (e instanceof ProviderError && e.message.includes("403")) {
      throw new ProviderError(
        "Google Classroom access was denied. Your school's Google admin may need to allow this app, or sign in with your school account.",
      );
    }
    throw e;
  }

  const results = await Promise.all(
    courses.map(async (c) => {
      const [work, subs] = await Promise.all([
        getJson<{ courseWork?: GCourseWork[] }>(
          `${API}/courses/${c.id}/courseWork?pageSize=60&orderBy=dueDate%20desc`,
          headers,
        ).catch(() => ({ courseWork: [] as GCourseWork[] })),
        getJson<{ studentSubmissions?: GSubmission[] }>(
          `${API}/courses/${c.id}/courseWork/-/studentSubmissions?userId=me&pageSize=200`,
          headers,
        ).catch(() => ({ studentSubmissions: [] as GSubmission[] })),
      ]);
      return mapClassroomCourse(c, work.courseWork ?? [], subs.studentSubmissions ?? []);
    }),
  );
  return { courses: results.map((r) => r.course), assignments: results.flatMap((r) => r.assignments) };
}
