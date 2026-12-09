import { cookies } from "next/headers";
import { seal, unseal } from "./crypto";

export const SESSION_COOKIE = "sh_session";
export const CONNECTIONS_COOKIE = "sh_conn";
const THIRTY_DAYS = 60 * 60 * 24 * 30;
const ONE_YEAR = 60 * 60 * 24 * 365;

export interface Session {
  user: { email: string; name?: string; picture?: string };
  google: { accessToken: string; refreshToken?: string; expiresAt: number; scope: string };
}

export interface Connections {
  canvas?: { baseUrl: string; token: string };
  aeries?: { baseUrl: string; cert: string; schoolCode: string; studentId: string };
  icalFeeds?: { name: string; url: string }[];
  manual?: { course: string; percent?: number; letter?: string; teacher?: string }[];
  gmailQuery?: string;
}

const cookieOptions = (maxAge: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge,
});

export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  return unseal<Session>(store.get(SESSION_COOKIE)?.value);
}

/** Only callable from Route Handlers and Server Actions (cookies are read-only in pages). */
export async function saveSession(session: Session): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, await seal({ ...session }, THIRTY_DAYS), cookieOptions(THIRTY_DAYS));
}

export async function clearSession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function getConnections(): Promise<Connections> {
  const store = await cookies();
  return (await unseal<Connections>(store.get(CONNECTIONS_COOKIE)?.value)) ?? {};
}

export async function saveConnections(conn: Connections): Promise<void> {
  const store = await cookies();
  const value = await seal({ ...conn }, ONE_YEAR);
  if (value.length > 3900) {
    throw new Error("Too much saved data to fit. Remove a calendar feed or manual class and try again.");
  }
  store.set(CONNECTIONS_COOKIE, value, cookieOptions(ONE_YEAR));
}

export async function clearConnections(): Promise<void> {
  const store = await cookies();
  store.delete(CONNECTIONS_COOKIE);
}
