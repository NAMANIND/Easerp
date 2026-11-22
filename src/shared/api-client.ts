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

async function request<T>(method: string, path: string, body?: unknown): Promise<{ data: T; meta?: { nextCursor?: string | null } }> {
  const res = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: "same-origin",
  });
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
  put: async <T>(path: string, body: unknown) => (await request<T>("PUT", path, body)).data,
};
