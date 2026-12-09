/**
 * Validates a user-supplied URL before the server fetches it, so one user cannot
 * make the server call internal addresses. Only https to a public hostname is allowed.
 */
export function assertPublicHttpsUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new Error("That doesn't look like a valid URL.");
  }
  if (url.protocol === "webcal:") url = new URL(url.href.replace(/^webcal:/, "https:"));
  if (url.protocol !== "https:") throw new Error("URL must start with https://");
  if (url.username || url.password) throw new Error("URL must not contain a username or password.");
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    !host.includes(".") ||
    /^[0-9.]+$/.test(host) || // IPv4 literal
    host.includes(":") // IPv6 literal
  ) {
    throw new Error("URL must point to a public website (no IP addresses or local hosts).");
  }
  return url;
}

/** Origin only (scheme + host), e.g. "https://myschool.instructure.com". */
export function normalizeBaseUrl(raw: string): string {
  return assertPublicHttpsUrl(raw.includes("://") ? raw : `https://${raw}`).origin;
}
