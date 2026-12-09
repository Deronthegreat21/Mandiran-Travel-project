import { fetchCanvas } from "./providers/canvas";
import { fetchClassroom } from "./providers/classroom";
import { fetchSchoolEmails } from "./providers/gmail";
import { fetchIcal } from "./providers/ical";
import { fetchAeries } from "./providers/aeries";
import { letterFromPercent, sortAssignments } from "./grades";
import type { Connections, Session } from "./session";
import type { Assignment, Course, DashboardData, SchoolEmail } from "./types";

function message(e: unknown): string {
  if (e instanceof Error) {
    if (e.name === "TimeoutError") return "Timed out waiting for a response.";
    return e.message;
  }
  return "Unknown error";
}

export async function buildDashboard(session: Session, conn: Connections): Promise<DashboardData> {
  const courses: Course[] = [];
  const assignments: Assignment[] = [];
  let emails: SchoolEmail[] = [];
  const errors: DashboardData["errors"] = [];
  const connected: string[] = ["Google Classroom", "Gmail"];

  const tasks: Promise<void>[] = [];
  const run = (label: string, fn: () => Promise<void>) =>
    tasks.push(fn().catch((e) => void errors.push({ source: label, message: message(e) })));

  const token = session.google.accessToken;
  run("Google Classroom", async () => {
    const r = await fetchClassroom(token);
    courses.push(...r.courses);
    assignments.push(...r.assignments);
  });
  run("Gmail", async () => {
    emails = await fetchSchoolEmails(token, conn.gmailQuery);
  });
  if (conn.canvas) {
    connected.push("Canvas");
    const { baseUrl, token: ct } = conn.canvas;
    run("Canvas", async () => {
      const r = await fetchCanvas(baseUrl, ct);
      courses.push(...r.courses);
      assignments.push(...r.assignments);
    });
  }
  if (conn.aeries) {
    connected.push("Aeries");
    const a = conn.aeries;
    run("Aeries", async () => {
      courses.push(...(await fetchAeries(a)).courses);
    });
  }
  for (const feed of conn.icalFeeds ?? []) {
    connected.push(feed.name);
    run(feed.name, async () => {
      assignments.push(...(await fetchIcal(feed.name, feed.url)));
    });
  }
  for (const [i, m] of (conn.manual ?? []).entries()) {
    courses.push({
      id: `manual-${i}`,
      source: "manual",
      name: m.course,
      teacher: m.teacher,
      percent: m.percent,
      letter: m.letter || letterFromPercent(m.percent),
    });
  }

  await Promise.all(tasks);

  return {
    user: session.user,
    courses: courses.sort((a, b) => a.name.localeCompare(b.name)),
    assignments: sortAssignments(assignments),
    emails: emails.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "")),
    errors,
    connected,
  };
}
