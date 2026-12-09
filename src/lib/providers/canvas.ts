import { getJson } from "../http";
import { letterFromPercent, statusFrom } from "../grades";
import type { Assignment, Course, ProviderResult } from "../types";

interface CanvasCourse {
  id: number;
  name: string;
  course_code?: string;
  access_restricted_by_date?: boolean;
  enrollments?: {
    type: string;
    computed_current_score?: number | null;
    computed_current_grade?: string | null;
  }[];
  teachers?: { display_name: string }[];
}

export interface CanvasPlannerItem {
  plannable_id: number | string;
  plannable_type: string;
  plannable_date?: string;
  context_name?: string;
  html_url?: string;
  plannable: { title?: string; due_at?: string | null; points_possible?: number | null };
  submissions?:
    | false
    | { submitted?: boolean; graded?: boolean; late?: boolean; missing?: boolean; excused?: boolean };
}

export function mapCanvasCourses(baseUrl: string, raw: CanvasCourse[]): Course[] {
  return raw
    .filter((c) => !c.access_restricted_by_date && c.name)
    .map((c) => {
      const enr = c.enrollments?.find((e) => e.type === "student") ?? c.enrollments?.[0];
      const percent = enr?.computed_current_score ?? undefined;
      return {
        id: `canvas-${c.id}`,
        source: "canvas" as const,
        name: c.name,
        teacher: c.teachers?.map((t) => t.display_name).join(", ") || undefined,
        percent: percent ?? undefined,
        letter: enr?.computed_current_grade ?? letterFromPercent(percent ?? undefined),
        url: `${baseUrl}/courses/${c.id}/grades`,
      };
    });
}

const ASSIGNMENT_TYPES = new Set(["assignment", "quiz", "discussion_topic", "assessment_request"]);

export function mapCanvasPlanner(baseUrl: string, items: CanvasPlannerItem[], now = new Date()): Assignment[] {
  return items
    .filter((i) => ASSIGNMENT_TYPES.has(i.plannable_type))
    .filter((i) => !(i.submissions && i.submissions.excused))
    .map((i) => {
      const sub = i.submissions || {};
      const due = i.plannable.due_at ?? i.plannable_date ?? undefined;
      return {
        id: `canvas-${i.plannable_type}-${i.plannable_id}`,
        source: "canvas" as const,
        courseName: i.context_name ?? "Canvas",
        title: i.plannable.title ?? "Untitled",
        due: due ?? undefined,
        status: statusFrom({ due: due ?? undefined, ...sub, now }),
        pointsPossible: i.plannable.points_possible ?? undefined,
        url: i.html_url ? new URL(i.html_url, baseUrl).href : undefined,
      };
    });
}

export async function fetchCanvas(baseUrl: string, token: string): Promise<ProviderResult> {
  const headers = { Authorization: `Bearer ${token}` };
  const start = new Date(Date.now() - 21 * 864e5).toISOString();
  const end = new Date(Date.now() + 45 * 864e5).toISOString();
  const [courses, planner] = await Promise.all([
    getJson<CanvasCourse[]>(
      `${baseUrl}/api/v1/courses?enrollment_state=active&enrollment_type=student&include[]=total_scores&include[]=teachers&per_page=100`,
      headers,
    ),
    getJson<CanvasPlannerItem[]>(
      `${baseUrl}/api/v1/planner/items?start_date=${encodeURIComponent(start)}&end_date=${encodeURIComponent(end)}&per_page=100`,
      headers,
    ),
  ]);
  return { courses: mapCanvasCourses(baseUrl, courses), assignments: mapCanvasPlanner(baseUrl, planner) };
}
