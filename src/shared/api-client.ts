/**
 * Typed fetch wrapper for our own API. Unwraps the `{ data }` envelope and throws ApiError for `{ error }`.
 * Both the mobile and desktop clients use this; never call fetch() on /api directly.
 */
export class ApiError extends Error {
  constructor(readonly code: string, message: string, readonly status: number, readonly fields?: Record<string, string>) {
    super(message);
  }
}

export interface Paged<T> { items: T[]; nextCursor: string | null }

/** A fresh unique key per write. Works on plain-http dev origins too, where crypto.randomUUID is unavailable. */
function newIdempotencyKey(): string {
  const c = globalThis.crypto;
  if (typeof c?.randomUUID === "function") return c.randomUUID();
  const b = c.getRandomValues(new Uint8Array(16));
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function request<T>(method: string, path: string, body?: unknown): Promise<{ data: T; meta?: { nextCursor?: string | null } }> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["content-type"] = "application/json";
  if (method === "POST") headers["idempotency-key"] = newIdempotencyKey();
  const send = () => fetch(path, {
    method,
    headers: Object.keys(headers).length ? headers : undefined,
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: "same-origin",
  });
  // A dropped connection (stale keep-alive, brief network blip) used to show "could not save" and work on the second tap.
  // Retry it quietly. The same Idempotency-Key is reused, so a write that did reach the server is never applied twice.
  let res: Response;
  for (let attempt = 0; ; attempt++) {
    try {
      res = await send();
      if (method === "GET" && [502, 503, 504].includes(res.status) && attempt < 2) { await sleep(300 * (attempt + 1)); continue; }
      break;
    } catch (e) {
      if (attempt >= 2) throw e;
      await sleep(300 * (attempt + 1));
    }
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = json.error ?? { code: "INTERNAL", message: "Something went wrong" };
    if (res.status === 401 && typeof window !== "undefined" && !path.includes("/auth/")) window.location.assign(path.startsWith("/api/admin") ? "/admin/login" : "/login");
    throw new ApiError(e.code, e.message, res.status, e.fields);
  }
  return json;
}

export const api = {
  get: async <T>(path: string) => (await request<T>("GET", path)).data,
  list: async <T>(path: string): Promise<Paged<T>> => {
    const r = await request<T[]>("GET", path);
    return { items: r.data, nextCursor: r.meta?.nextCursor ?? null };
  },
  post: async <T>(path: string, body?: unknown) => (await request<T>("POST", path, body ?? {})).data,
  patch: async <T>(path: string, body: unknown) => (await request<T>("PATCH", path, body)).data,
  delete: async <T>(path: string) => (await request<T>("DELETE", path)).data,
  put: async <T>(path: string, body: unknown) => (await request<T>("PUT", path, body)).data,
};
