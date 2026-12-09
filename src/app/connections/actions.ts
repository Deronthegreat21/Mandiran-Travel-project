"use server";

import { redirect } from "next/navigation";
import { getJson } from "@/lib/http";
import { revokeToken } from "@/lib/google-auth";
import { assertPublicHttpsUrl, normalizeBaseUrl } from "@/lib/safe-url";
import { clearConnections, clearSession, getConnections, getSession, saveConnections, type Connections } from "@/lib/session";

function str(form: FormData, key: string, max = 500): string {
  return String(form.get(key) ?? "").trim().slice(0, max);
}

async function update(mutate: (c: Connections) => Promise<string | void> | string | void): Promise<never> {
  if (!(await getSession())) redirect("/");
  let msg: string;
  let kind = "ok";
  try {
    const conn = await getConnections();
    msg = (await mutate(conn)) || "Saved.";
    await saveConnections(conn);
  } catch (e) {
    msg = e instanceof Error ? e.message : "Something went wrong.";
    kind = "error";
  }
  redirect(`/connections?${kind}=${encodeURIComponent(msg)}`);
}

export async function saveCanvas(form: FormData) {
  await update(async (c) => {
    const baseUrl = normalizeBaseUrl(str(form, "baseUrl"));
    const token = str(form, "token", 200);
    if (!token) throw new Error("Paste your Canvas access token.");
    try {
      const me = await getJson<{ name?: string }>(`${baseUrl}/api/v1/users/self`, { Authorization: `Bearer ${token}` });
      c.canvas = { baseUrl, token };
      return `Canvas connected${me.name ? ` as ${me.name}` : ""}.`;
    } catch (e) {
      throw new Error(`Couldn't connect to Canvas: ${e instanceof Error ? e.message : "unknown error"}`);
    }
  });
}

export async function removeCanvas() {
  await update((c) => {
    delete c.canvas;
    return "Canvas disconnected.";
  });
}

export async function saveAeries(form: FormData) {
  await update((c) => {
    const baseUrl = assertPublicHttpsUrl(str(form, "baseUrl")).href.replace(/\/$/, "");
    const cert = str(form, "cert", 200);
    const schoolCode = str(form, "schoolCode", 20);
    const studentId = str(form, "studentId", 30);
    if (!cert || !schoolCode || !studentId) throw new Error("Fill in every Aeries field.");
    c.aeries = { baseUrl, cert, schoolCode, studentId };
    return "Aeries saved. Check the dashboard to see if grades load.";
  });
}

export async function removeAeries() {
  await update((c) => {
    delete c.aeries;
    return "Aeries disconnected.";
  });
}

export async function addFeed(form: FormData) {
  await update((c) => {
    const name = str(form, "name", 40) || "Calendar";
    const url = assertPublicHttpsUrl(str(form, "url", 1000)).href;
    c.icalFeeds = [...(c.icalFeeds ?? []), { name, url }];
    return `Added "${name}".`;
  });
}

export async function removeFeed(form: FormData) {
  await update((c) => {
    const i = Number(form.get("index"));
    c.icalFeeds = (c.icalFeeds ?? []).filter((_, idx) => idx !== i);
    return "Feed removed.";
  });
}

export async function addManual(form: FormData) {
  await update((c) => {
    const course = str(form, "course", 60);
    if (!course) throw new Error("Enter a class name.");
    const pctRaw = str(form, "percent", 10);
    const percent = pctRaw ? Number(pctRaw) : undefined;
    if (percent !== undefined && (Number.isNaN(percent) || percent < 0 || percent > 150)) {
      throw new Error("Percent must be a number between 0 and 150.");
    }
    c.manual = [
      ...(c.manual ?? []),
      { course, percent, letter: str(form, "letter", 4) || undefined, teacher: str(form, "teacher", 60) || undefined },
    ];
    return `Added ${course}.`;
  });
}

export async function removeManual(form: FormData) {
  await update((c) => {
    const i = Number(form.get("index"));
    c.manual = (c.manual ?? []).filter((_, idx) => idx !== i);
    return "Class removed.";
  });
}

export async function saveGmailQuery(form: FormData) {
  await update((c) => {
    const q = str(form, "query", 500);
    c.gmailQuery = q || undefined;
    return q ? "Gmail filter saved." : "Gmail filter reset to the default.";
  });
}

export async function deleteEverything() {
  const session = await getSession();
  if (session) await revokeToken(session.google.refreshToken ?? session.google.accessToken);
  await clearConnections();
  await clearSession();
  redirect("/?error=" + encodeURIComponent("All your SchoolHub data was deleted and Google access was revoked."));
}
