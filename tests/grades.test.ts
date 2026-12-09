import { test } from "node:test";
import assert from "node:assert/strict";
import { estimatePercent, letterFromPercent, sortAssignments, statusFrom } from "../src/lib/grades";
import type { Assignment } from "../src/lib/types";

test("letterFromPercent uses the standard scale", () => {
  assert.equal(letterFromPercent(98), "A+");
  assert.equal(letterFromPercent(90), "A-");
  assert.equal(letterFromPercent(82.9), "B-");
  assert.equal(letterFromPercent(59), "F");
  assert.equal(letterFromPercent(undefined), undefined);
});

test("estimatePercent ignores ungraded work", () => {
  assert.equal(estimatePercent([{ score: 9, pointsPossible: 10 }, { score: 15, pointsPossible: 20 }, { pointsPossible: 50 }]), 80);
  assert.equal(estimatePercent([{ pointsPossible: 10 }]), undefined);
});

test("statusFrom", () => {
  const now = new Date("2026-12-09T12:00:00Z");
  assert.equal(statusFrom({ due: "2026-12-01T00:00:00Z", now }), "missing");
  assert.equal(statusFrom({ due: "2026-12-20T00:00:00Z", now }), "upcoming");
  assert.equal(statusFrom({ due: "2026-12-01T00:00:00Z", submitted: true, late: true, now }), "late");
  assert.equal(statusFrom({ submitted: true, graded: true, now }), "graded");
  assert.equal(statusFrom({ missing: true, due: "2026-12-20T00:00:00Z", now }), "missing");
});

test("sortAssignments puts missing first, then soonest due", () => {
  const a = (id: string, status: Assignment["status"], due?: string): Assignment => ({ id, status, due, source: "manual", courseName: "", title: id });
  const sorted = sortAssignments([a("g", "graded"), a("u2", "upcoming", "2026-12-20"), a("m", "missing", "2026-12-01"), a("u1", "upcoming", "2026-12-10")]);
  assert.deepEqual(sorted.map((x) => x.id), ["m", "u1", "u2", "g"]);
});
