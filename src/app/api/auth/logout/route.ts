import { NextResponse } from "next/server";
import { appUrl } from "@/lib/google-auth";
import { clearSession } from "@/lib/session";

// POST only, so a link on another site can't sign you out.
export async function POST() {
  await clearSession();
  return NextResponse.redirect(`${appUrl()}/`, { status: 303 });
}
