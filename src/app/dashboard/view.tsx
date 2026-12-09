"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { SOURCE_LABELS, type Assignment, type AssignmentStatus, type Course, type DashboardData } from "@/lib/types";

type Filter = "todo" | "missing" | "upcoming" | "done" | "all";

const STATUS_LABEL: Record<AssignmentStatus, string> = {
  missing: "Missing",
  upcoming: "Upcoming",
  late: "Turned in late",
  submitted: "Turned in",
  graded: "Graded",
};

function gradeClass(c: Course): string {
  if (c.percent === undefined) return "";
  if (c.percent >= 85) return "good";
  if (c.percent >= 70) return "ok";
  return "bad";
}

function formatDue(iso?: string): string {
  if (!iso) return "No due date";
  const d = new Date(iso);
  const days = Math.round((new Date(d.toDateString()).getTime() - new Date(new Date().toDateString()).getTime()) / 864e5);
  const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (days === 0) return `Today ${time}`;
  if (days === 1) return `Tomorrow ${time}`;
  if (days === -1) return `Yesterday ${time}`;
  if (days > 1 && days < 7) return `${d.toLocaleDateString([], { weekday: "long" })} ${time}`;
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

export function DashboardView({ firstName }: { firstName?: string }) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("todo");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (res.status === 401) {
        window.location.href = "/?error=" + encodeURIComponent("Please sign in again.");
        return;
      }
      if (!res.ok) throw new Error(`Couldn't load your dashboard (${res.status}).`);
      setData(await res.json());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const assignments = useMemo(() => {
    const list = data?.assignments ?? [];
    switch (filter) {
      case "todo": return list.filter((a) => a.status === "missing" || a.status === "upcoming");
      case "missing": return list.filter((a) => a.status === "missing");
      case "upcoming": return list.filter((a) => a.status === "upcoming");
      case "done": return list.filter((a) => ["submitted", "late", "graded"].includes(a.status));
      default: return list;
    }
  }, [data, filter]);

  const stats = useMemo(() => {
    const list = data?.assignments ?? [];
    const weekAhead = Date.now() + 7 * 864e5;
    const graded = (data?.courses ?? []).filter((c) => c.percent !== undefined);
    return {
      missing: list.filter((a) => a.status === "missing").length,
      dueThisWeek: list.filter((a) => a.status === "upcoming" && a.due && Date.parse(a.due) <= weekAhead).length,
      average: graded.length ? graded.reduce((s, c) => s + c.percent!, 0) / graded.length : undefined,
      classes: data?.courses.length ?? 0,
    };
  }, [data]);

  return (
    <>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: "1rem" }}>
        <div>
          <h1>Hi{firstName ? `, ${firstName}` : ""} 👋</h1>
          <span className="muted small">
            {data ? `Connected: ${data.connected.join(", ")}` : "Loading your classes…"}
          </span>
        </div>
        <div className="row">
          <Link className="btn" href="/connections">+ Connect more</Link>
          <button className="btn" onClick={load} disabled={loading}>{loading ? "Refreshing…" : "↻ Refresh"}</button>
        </div>
      </div>

      {error && <div className="alert error" role="alert">{error}</div>}
      {data?.errors.map((e) => (
        <div key={e.source} className="alert" role="status">
          <strong>{e.source}:</strong> {e.message}{" "}
          <Link href="/connections">Fix in Connections</Link>
        </div>
      ))}

      <div className="grid cols-4" style={{ marginBottom: "1rem" }}>
        <Stat label="Missing assignments" value={data ? String(stats.missing) : "–"} tone={stats.missing ? "bad" : "good"} />
        <Stat label="Due in the next 7 days" value={data ? String(stats.dueThisWeek) : "–"} />
        <Stat label="Average grade" value={stats.average !== undefined ? `${stats.average.toFixed(1)}%` : "–"} />
        <Stat label="Classes" value={data ? String(stats.classes) : "–"} />
      </div>

      <div className="grid main">
        <section className="card" aria-labelledby="hw">
          <h2 id="hw">Assignments</h2>
          <div className="tabs" role="group" aria-label="Filter assignments">
            {(["todo", "missing", "upcoming", "done", "all"] as Filter[]).map((f) => (
              <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>
                {{ todo: "To do", missing: "Missing", upcoming: "Upcoming", done: "Done", all: "All" }[f]}
              </button>
            ))}
          </div>
          {loading && !data ? <Skeleton /> : <AssignmentList items={assignments} />}
        </section>

        <div className="grid">
          <section className="card" aria-labelledby="grades">
            <h2 id="grades">Grades</h2>
            {loading && !data ? <Skeleton /> : <GradeList courses={data?.courses ?? []} />}
          </section>
          <section className="card" aria-labelledby="mail">
            <h2 id="mail">School email</h2>
            {loading && !data ? (
              <Skeleton />
            ) : data?.emails.length ? (
              <ul className="list">
                {data.emails.map((m) => (
                  <li key={m.id} style={{ display: "block" }}>
                    <a href={m.url} target="_blank" rel="noreferrer" className="title">{m.subject}</a>
                    <div className="small muted">
                      {m.from}{m.date ? ` · ${new Date(m.date).toLocaleDateString([], { month: "short", day: "numeric" })}` : ""}
                    </div>
                    <div className="small" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.snippet}</div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">No school-related emails in the last two weeks.</p>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "good" | "bad" }) {
  return (
    <div className="card stat">
      <div className={`num grade ${tone ?? ""}`} style={{ textAlign: "left" }}>{value}</div>
      <div className="label">{label}</div>
    </div>
  );
}

function AssignmentList({ items }: { items: Assignment[] }) {
  if (!items.length) return <p className="muted">Nothing here. 🎉</p>;
  return (
    <ul className="list">
      {items.slice(0, 80).map((a) => (
        <li key={a.id}>
          <div style={{ minWidth: 0 }}>
            <div className="title">
              {a.url ? <a href={a.url} target="_blank" rel="noreferrer">{a.title}</a> : a.title}
            </div>
            <div className="small muted">
              {a.courseName} · {formatDue(a.due)}
              {typeof a.score === "number" && a.pointsPossible ? ` · ${a.score}/${a.pointsPossible}` : ""}
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <span className={`pill ${a.status}`}>{STATUS_LABEL[a.status]}</span>
            <div><span className="pill src">{SOURCE_LABELS[a.source]}</span></div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function GradeList({ courses }: { courses: Course[] }) {
  if (!courses.length)
    return (
      <p className="muted">
        No classes yet. <Link href="/connections">Connect Canvas, Aeries or add a class</Link>.
      </p>
    );
  return (
    <ul className="list">
      {courses.map((c) => (
        <li key={c.id}>
          <div style={{ minWidth: 0 }}>
            <div className="title">{c.url ? <a href={c.url} target="_blank" rel="noreferrer">{c.name}</a> : c.name}</div>
            <div className="small muted">
              {SOURCE_LABELS[c.source]}
              {c.teacher ? ` · ${c.teacher}` : ""}
              {c.estimated ? " · estimated from graded work" : ""}
            </div>
          </div>
          <div className={`grade ${gradeClass(c)}`}>
            {c.letter ?? "—"}
            {c.percent !== undefined && <div className="small muted" style={{ fontWeight: 500 }}>{c.percent.toFixed(1)}%</div>}
          </div>
        </li>
      ))}
    </ul>
  );
}

function Skeleton() {
  return (
    <div aria-label="Loading">
      <div className="skeleton" /><div className="skeleton" style={{ width: "80%" }} /><div className="skeleton" style={{ width: "60%" }} />
    </div>
  );
}
