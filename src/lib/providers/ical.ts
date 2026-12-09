import { getText } from "../http";
import { statusFrom } from "../grades";
import { assertPublicHttpsUrl } from "../safe-url";
import type { Assignment } from "../types";

export interface IcalEvent { uid?: string; summary?: string; start?: string; url?: string; description?: string }

function unfold(text: string): string[] {
  return text.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "").split("\n");
}

function unescapeText(v: string): string {
  return v.replace(/\\n/gi, "\n").replace(/\\,/g, ",").replace(/\;/g, ";").replace(/\\\\/g, "\\");
}

export function parseIcalDate(value: string): string | undefined {
  const m = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
  if (!m) return undefined;
  const [, y, mo, d, h, mi, s, z] = m;
  if (!h) return new Date(Date.UTC(+y, +mo - 1, +d, 23, 59)).toISOString(); // all-day: due end of day
  const args = [+y, +mo - 1, +d, +h, +mi, +(s ?? 0)] as const;
  return (z ? new Date(Date.UTC(...args)) : new Date(...args)).toISOString();
}

export function parseIcal(text: string): IcalEvent[] {
  const events: IcalEvent[] = [];
  let cur: IcalEvent | null = null;
  for (const line of unfold(text)) {
    if (line === "BEGIN:VEVENT") cur = {};
    else if (line === "END:VEVENT") {
      if (cur) events.push(cur);
      cur = null;
    } else if (cur) {
      const idx = line.indexOf(":");
      if (idx < 0) continue;
      const key = line.slice(0, idx).split(";")[0].toUpperCase();
      const value = line.slice(idx + 1);
      if (key === "UID") cur.uid = value;
      else if (key === "SUMMARY") cur.summary = unescapeText(value);
      else if (key === "DTSTART") cur.start = parseIcalDate(value);
      else if (key === "URL") cur.url = value;
      else if (key === "DESCRIPTION") cur.description = unescapeText(value);
    }
  }
  return events;
}

/** Many LMS feeds put the class in brackets: "Essay draft [English 10]". */
export function splitCourse(summary: string, fallback: string): { title: string; course: string } {
  const m = summary.match(/^(.*?)\s*\[([^\]]+)\]\s*$/);
  return m ? { title: m[1] || summary, course: m[2] } : { title: summary, course: fallback };
}

export function icalToAssignments(feedName: string, events: IcalEvent[], now = new Date()): Assignment[] {
  const from = now.getTime() - 14 * 864e5;
  const to = now.getTime() + 45 * 864e5;
  return events
    .filter((e) => e.start && e.summary)
    .filter((e) => {
      const t = Date.parse(e.start!);
      return t >= from && t <= to;
    })
    .map((e, i) => {
      const { title, course } = splitCourse(e.summary!, feedName);
      const isFuture = Date.parse(e.start!) >= now.getTime();
      return {
        id: `ical-${feedName}-${e.uid ?? i}`,
        source: "ical" as const,
        courseName: course,
        title,
        due: e.start,
        // Calendar feeds don't say whether work was turned in, so past items are shown as "due" history, not missing.
        status: isFuture ? statusFrom({ due: e.start, now }) : "submitted",
        url: e.url && /^https:\/\//.test(e.url) ? e.url : undefined,
      };
    });
}

export async function fetchIcal(name: string, url: string): Promise<Assignment[]> {
  const safe = assertPublicHttpsUrl(url);
  return icalToAssignments(name, parseIcal(await getText(safe.href)));
}
