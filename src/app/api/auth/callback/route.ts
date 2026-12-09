import { NextResponse, type NextRequest } from "next/server";
import { appUrl, exchangeCode } from "@/lib/google-auth";
import { saveSession } from "@/lib/session";

export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const fail = (reason: string) => NextResponse.redirect(`${appUrl()}/?error=${encodeURIComponent(reason)}`);

  const error = url.searchParams.get("error");
  if (error) return fail(error === "access_denied" ? "You cancelled Google sign-in." : error);

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const expected = req.cookies.get("sh_oauth_state")?.value;
  if (!code || !state || !expected || state !== expected) return fail("Sign-in expired. Please try again.");

  try {
    const session = await exchangeCode(code);
    await saveSession(session);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Sign-in failed.");
  }
  const res = NextResponse.redirect(`${appUrl()}/dashboard`);
  res.cookies.delete("sh_oauth_state");
  return res;
}
