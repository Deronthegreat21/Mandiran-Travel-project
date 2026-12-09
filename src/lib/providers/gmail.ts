import { getJson } from "../http";
import type { SchoolEmail } from "../types";

const API = "https://gmail.googleapis.com/gmail/v1/users/me";

export const DEFAULT_GMAIL_QUERY =
  "newer_than:14d -category:promotions -category:social " +
  "(from:instructure.com OR from:classroom.google.com OR from:aeries OR " +
  "subject:(assignment OR grade OR graded OR homework OR quiz OR test OR exam OR due OR missing OR teacher OR class))";

interface GMessage {
  id: string;
  snippet?: string;
  payload?: { headers?: { name: string; value: string }[] };
}

function decodeEntities(s: string): string {
  return s
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

export async function fetchSchoolEmails(accessToken: string, query?: string): Promise<SchoolEmail[]> {
  const headers = { Authorization: `Bearer ${accessToken}` };
  const q = encodeURIComponent(query?.trim() || DEFAULT_GMAIL_QUERY);
  const list = await getJson<{ messages?: { id: string }[] }>(`${API}/messages?maxResults=15&q=${q}`, headers);
  const messages = await Promise.all(
    (list.messages ?? []).map((m) =>
      getJson<GMessage>(
        `${API}/messages/${m.id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`,
        headers,
      ).catch(() => null),
    ),
  );
  return messages
    .filter((m): m is GMessage => m !== null)
    .map((m) => {
      const h = (name: string) => m.payload?.headers?.find((x) => x.name.toLowerCase() === name)?.value ?? "";
      const date = h("date");
      return {
        id: m.id,
        from: h("from").replace(/<.*>/, "").replace(/"/g, "").trim() || h("from"),
        subject: h("subject") || "(no subject)",
        snippet: decodeEntities(m.snippet ?? ""),
        date: date && !Number.isNaN(Date.parse(date)) ? new Date(date).toISOString() : undefined,
        url: `https://mail.google.com/mail/u/0/#all/${m.id}`,
      };
    });
}
