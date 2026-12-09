import { getJson } from "../http";
import { letterFromPercent } from "../grades";
import type { Course, ProviderResult } from "../types";

/**
 * Aeries official API (v5). Requires a certificate issued by your school district
 * (sent in the AERIES-CERT header). Students usually can't get one themselves; ask
 * your district's Aeries administrator. Field names vary slightly between districts
 * and Aeries versions, so mapping is defensive.
 */
type Row = Record<string, unknown>;

function pick(row: Row, keys: string[]): unknown {
  for (const k of keys) if (row[k] !== undefined && row[k] !== null && row[k] !== "") return row[k];
  return undefined;
}

export function mapAeriesRows(rows: Row[]): Course[] {
  const seen = new Map<string, Course>();
  for (const row of rows) {
    const name = pick(row, ["CourseTitle", "CourseName", "Name", "Title", "CourseLongName"]);
    if (typeof name !== "string") continue;
    const rawPercent = pick(row, ["Percent", "CurrentPercent", "PercentGrade", "Score"]);
    const percent = typeof rawPercent === "number" ? rawPercent : rawPercent ? parseFloat(String(rawPercent)) : undefined;
    const mark = pick(row, ["Mark", "CurrentMark", "Grade", "LetterGrade"]);
    const teacher = pick(row, ["TeacherName", "Teacher", "TeacherLastName"]);
    const period = pick(row, ["Period"]);
    const key = `${name}-${period ?? ""}`;
    // Later rows (later grading periods) overwrite earlier ones.
    seen.set(key, {
      id: `aeries-${key}`,
      source: "aeries",
      name: period ? `${name} (P${period})` : name,
      teacher: typeof teacher === "string" ? teacher : undefined,
      percent: percent !== undefined && !Number.isNaN(percent) ? percent : undefined,
      letter: typeof mark === "string" && mark.trim() ? mark.trim() : letterFromPercent(percent),
    });
  }
  return [...seen.values()];
}

export async function fetchAeries(conf: {
  baseUrl: string;
  cert: string;
  schoolCode: string;
  studentId: string;
}): Promise<ProviderResult> {
  const sc = encodeURIComponent(conf.schoolCode);
  const id = encodeURIComponent(conf.studentId);
  const root = conf.baseUrl.replace(/\/$/, "");
  const data = await getJson<unknown>(`${root}/api/v5/schools/${sc}/ReportCard/${id}`, { "AERIES-CERT": conf.cert });
  const rows: Row[] = Array.isArray(data)
    ? (data as Row[]).flatMap((r) => (Array.isArray(r.Grades) ? (r.Grades as Row[]) : [r]))
    : [];
  return { courses: mapAeriesRows(rows), assignments: [] };
}
