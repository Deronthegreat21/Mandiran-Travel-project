import { NextResponse } from "next/server";
import { ensureFreshToken } from "@/lib/google-auth";
import { buildDashboard } from "@/lib/dashboard";
import { getConnections, getSession, saveSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const current = await getSession();
  if (!current) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  let session = current;
  try {
    const fresh = await ensureFreshToken(current);
    session = fresh.session;
    if (fresh.refreshed) await saveSession(session);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Sign-in expired" }, { status: 401 });
  }

  const data = await buildDashboard(session, await getConnections());
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
