import type { Assignment, AssignmentStatus } from "./types";

const SCALE: [number, string][] = [
  [97, "A+"], [93, "A"], [90, "A-"],
  [87, "B+"], [83, "B"], [80, "B-"],
  [77, "C+"], [73, "C"], [70, "C-"],
  [67, "D+"], [63, "D"], [60, "D-"],
];

export function letterFromPercent(percent: number | undefined): string | undefined {
  if (percent === undefined || Number.isNaN(percent)) return undefined;
  for (const [min, letter] of SCALE) if (percent >= min) return letter;
  return "F";
}

/** Unweighted percent from graded assignments (sum earned / sum possible). */
export function estimatePercent(items: { score?: number; pointsPossible?: number }[]): number | undefined {
  let earned = 0;
  let possible = 0;
  for (const it of items) {
    if (typeof it.score === "number" && typeof it.pointsPossible === "number" && it.pointsPossible > 0) {
      earned += it.score;
      possible += it.pointsPossible;
    }
  }
  if (possible === 0) return undefined;
  return Math.round((earned / possible) * 1000) / 10;
}

export function statusFrom(opts: {
  due?: string;
  submitted?: boolean;
  graded?: boolean;
  late?: boolean;
  missing?: boolean;
  now?: Date;
}): AssignmentStatus {
  const now = opts.now ?? new Date();
  if (opts.graded) return "graded";
  if (opts.missing) return "missing";
  if (opts.submitted) return opts.late ? "late" : "submitted";
  if (opts.due && new Date(opts.due).getTime() < now.getTime()) return "missing";
  return "upcoming";
}

const STATUS_ORDER: Record<AssignmentStatus, number> = { missing: 0, upcoming: 1, late: 2, submitted: 3, graded: 4 };

export function sortAssignments(list: Assignment[]): Assignment[] {
  return [...list].sort((a, b) => {
    const s = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
    if (s !== 0) return s;
    const ad = a.due ? Date.parse(a.due) : Infinity;
    const bd = b.due ? Date.parse(b.due) : Infinity;
    return ad - bd;
  });
}
