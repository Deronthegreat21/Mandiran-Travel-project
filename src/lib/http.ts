export class ProviderError extends Error {}

export async function getJson<T>(url: string, headers: Record<string, string>, timeoutMs = 15000): Promise<T> {
  const res = await fetch(url, {
    headers: { Accept: "application/json", ...headers },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (res.status === 401) throw new ProviderError("Access was denied (401). Check your token or reconnect.");
  if (res.status === 403) throw new ProviderError("Permission denied (403). Your school may not allow this access.");
  if (!res.ok) throw new ProviderError(`Request failed with status ${res.status}.`);
  return (await res.json()) as T;
}

export async function getText(url: string, timeoutMs = 15000): Promise<string> {
  const res = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new ProviderError(`Request failed with status ${res.status}.`);
  const text = await res.text();
  if (text.length > 5_000_000) throw new ProviderError("Feed is too large.");
  return text;
}
