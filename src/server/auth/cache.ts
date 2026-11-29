/**
 * Short-lived in-memory cache for the sign-in lookups every request repeats (session, role, organization).
 * Each of those is a database round trip, so skipping them is the single biggest saving per request.
 *
 * Safety: entries live at most TTL_MS, and ANY write to the tables they were read from (sessions, users, roles,
 * memberships, organizations, modules, admins, impersonation) clears the whole cache on this server instance
 * (see the extension in db/client.ts). So a logout, role change, suspension or password reset takes effect at
 * once on the instance that handled it, and within TTL_MS on any other instance.
 */
const TTL_MS = 60_000;
const MAX_ENTRIES = 2_000;

const store = new Map<string, { exp: number; value: unknown }>();

export function cacheGet<T>(key: string): T | undefined {
  const hit = store.get(key);
  if (!hit) return undefined;
  if (hit.exp < Date.now()) { store.delete(key); return undefined; }
  return hit.value as T;
}

export function cacheSet<T>(key: string, value: T): T {
  if (store.size >= MAX_ENTRIES) store.delete(store.keys().next().value as string);
  store.set(key, { exp: Date.now() + TTL_MS, value });
  return value;
}

export const invalidateAuthCache = () => store.clear();

/**
 * Called after a write to an auth table. Clears now, and once more shortly after: a write inside a database transaction
 * is not visible to other requests until the transaction commits, and a request that re-cached the old row in between
 * must not keep it for the whole TTL.
 */
export function invalidateAfterWrite() {
  store.clear();
  setTimeout(() => store.clear(), 5_000).unref?.();
}
