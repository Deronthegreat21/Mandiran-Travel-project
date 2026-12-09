import type { Session } from "./session";

export const GOOGLE_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/classroom.courses.readonly",
  "https://www.googleapis.com/auth/classroom.coursework.me.readonly",
  "https://www.googleapis.com/auth/gmail.readonly",
];

function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set. See README.md for setup.`);
  return v;
}

export function appUrl(): string {
  return (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

export function redirectUri(): string {
  return `${appUrl()}/api/auth/callback`;
}

export function buildAuthUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: env("GOOGLE_CLIENT_ID"),
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: GOOGLE_SCOPES.join(" "),
    access_type: "offline",
    include_granted_scopes: "true",
    prompt: "consent",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

interface TokenResponse {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  scope: string;
  id_token?: string;
  error?: string;
  error_description?: string;
}

async function tokenRequest(body: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env("GOOGLE_CLIENT_ID"),
      client_secret: env("GOOGLE_CLIENT_SECRET"),
      ...body,
    }),
    cache: "no-store",
  });
  const json = (await res.json()) as TokenResponse;
  if (!res.ok) throw new Error(json.error_description ?? json.error ?? `Google token error ${res.status}`);
  return json;
}

export async function exchangeCode(code: string): Promise<Session> {
  const tokens = await tokenRequest({ code, grant_type: "authorization_code", redirect_uri: redirectUri() });
  const profileRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
    cache: "no-store",
  });
  if (!profileRes.ok) throw new Error("Could not read your Google profile.");
  const profile = (await profileRes.json()) as { email: string; name?: string; picture?: string };
  return {
    user: { email: profile.email, name: profile.name, picture: profile.picture },
    google: {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      expiresAt: Date.now() + tokens.expires_in * 1000,
      scope: tokens.scope,
    },
  };
}

/** Returns a session whose access token is valid for at least another minute, refreshing if needed. */
export async function ensureFreshToken(session: Session): Promise<{ session: Session; refreshed: boolean }> {
  if (session.google.expiresAt - Date.now() > 60_000) return { session, refreshed: false };
  if (!session.google.refreshToken) throw new Error("Your Google sign-in expired. Please sign in again.");
  const tokens = await tokenRequest({ refresh_token: session.google.refreshToken, grant_type: "refresh_token" });
  return {
    refreshed: true,
    session: {
      ...session,
      google: {
        ...session.google,
        accessToken: tokens.access_token,
        expiresAt: Date.now() + tokens.expires_in * 1000,
        scope: tokens.scope ?? session.google.scope,
      },
    },
  };
}

export async function revokeToken(token: string): Promise<void> {
  await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: "POST" }).catch(
    () => undefined,
  );
}
