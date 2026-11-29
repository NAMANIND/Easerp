import type { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { z, ZodError, type ZodType } from "zod";
import { loadAdminCtx, loadTenantCtx, type AdminCtx, type TenantCtx } from "../auth/context";
import type { Permission } from "../permissions";
import { AppError } from "./errors";
import { claimIdempotencyKey, completeIdempotencyKey, releaseIdempotencyKey } from "./idempotency";
import { fail, ok } from "./respond";

/** Return this from a list handler to get `{ data: items, meta: { nextCursor } }`. */
export class Page<T> {
  constructor(readonly items: T[], readonly nextCursor: string | null) {}
}
/** Return this to send a non-200 success (e.g. 201 Created). */
export class Created<T> {
  constructor(readonly data: T) {}
}

type Auth = "public" | "admin" | "tenant";
type CtxFor<A extends Auth> = A extends "admin" ? AdminCtx : A extends "tenant" ? TenantCtx : null;
type Out<S> = S extends ZodType ? z.output<S> : undefined;

interface RouteOptions<A extends Auth, B, Q> {
  /** Who may call this: "public" (nobody signed in), "admin" (platform staff) or "tenant" (a client org user). */
  auth: A;
  /** Tenant routes only: permission the caller's role must have (this also checks the module is enabled). */
  permission?: Permission;
  /** Zod schema for the JSON body. */
  body?: B;
  /** Zod schema for the query string. */
  query?: Q;
  /**
   * Tenant routes only: honour an `Idempotency-Key` header. The first request runs; a repeat with the same key
   * returns the stored response instead of running again (double taps, retries). Use on money-moving POSTs.
   */
  idempotent?: boolean;
  handler: (args: {
    ctx: CtxFor<A>;
    body: Out<B>;
    query: Out<Q>;
    /** Dynamic route segments, e.g. { id } for /orgs/[id]. */
    params: Record<string, string>;
    req: NextRequest;
  }) => Promise<unknown>;
}

type NextCtx = { params: Promise<Record<string, string>> };

/**
 * The one way to write an API endpoint. It handles sign-in checks, permissions, input validation,
 * the response envelope and error mapping, so a route file only contains the route's own logic.
 *
 *   export const GET = route({ auth: "admin", handler: async ({ ctx }) => listThings() });
 */
export function route<A extends Auth, B extends ZodType | undefined = undefined, Q extends ZodType | undefined = undefined>(
  opts: RouteOptions<A, B, Q>,
) {
  return async (req: NextRequest, next: NextCtx): Promise<Response> => {
    try {
      const ctx = (await resolveCtx(opts.auth)) as CtxFor<A>;

      if (opts.auth === "tenant") {
        const t = ctx as TenantCtx;
        if (t.readOnly && req.method !== "GET") {
          throw new AppError("READ_ONLY_SESSION", "This session is read-only");
        }
        if (opts.permission) t.require(opts.permission);
      }

      const body = opts.body ? opts.body.parse(await readJson(req)) : undefined;
      const query = opts.query ? opts.query.parse(Object.fromEntries(req.nextUrl.searchParams)) : undefined;
      const params = next?.params ? await next.params : {};

      let claimedKey: { orgId: string; key: string } | null = null;
      if (opts.idempotent && opts.auth === "tenant") {
        const key = req.headers.get("idempotency-key");
        if (key) {
          const orgId = (ctx as TenantCtx).orgId;
          const claim = await claimIdempotencyKey(orgId, key, `${req.method} ${req.nextUrl.pathname}`);
          if ("replay" in claim) {
            return new Response(claim.replay.body, { status: claim.replay.status, headers: { "content-type": "application/json", "idempotent-replay": "true" } });
          }
          claimedKey = { orgId, key };
        }
      }

      let response: Response;
      try {
        const result = await retryTransient(() => opts.handler({ ctx, body: body as Out<B>, query: query as Out<Q>, params, req }));
        if (result instanceof Response) response = result; // raw responses (files) pass through untouched
        else if (result instanceof Page) response = ok(result.items, { meta: { nextCursor: result.nextCursor } });
        else if (result instanceof Created) response = ok(result.data, { status: 201 });
        else response = ok(result ?? { done: true });
      } catch (e) {
        if (claimedKey) await releaseIdempotencyKey(claimedKey.orgId, claimedKey.key);
        throw e;
      }
      if (claimedKey) {
        await completeIdempotencyKey(claimedKey.orgId, claimedKey.key, { status: response.status, body: await response.clone().text() });
      }
      return response;
    } catch (e) {
      return fail(toAppError(e));
    }
  };
}

/**
 * Connection-level database failures (pool timeout, server closed the connection, a transaction that timed out and was
 * rolled back). Nothing was committed, so running the handler once more is safe and hides a one-off blip from the user.
 */
const TRANSIENT = new Set(["P1001", "P1002", "P1008", "P1017", "P2024", "P2028"]);
async function retryTransient<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (e) {
    const code = (e instanceof Prisma.PrismaClientKnownRequestError || e instanceof Prisma.PrismaClientInitializationError) ? (e as { errorCode?: string; code?: string }).code ?? (e as { errorCode?: string }).errorCode : undefined;
    if (code && TRANSIENT.has(code)) { console.warn(`retrying after transient database error ${code}`); return run(); }
    throw e;
  }
}

async function resolveCtx(auth: Auth) {
  if (auth === "admin") return loadAdminCtx();
  if (auth === "tenant") return loadTenantCtx();
  return null;
}

async function readJson(req: Request) {
  try {
    return await req.json();
  } catch {
    throw new AppError("VALIDATION", "Request body must be valid JSON");
  }
}

function toAppError(e: unknown): AppError {
  if (e instanceof AppError) return e;
  if (e instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of e.issues) fields[issue.path.join(".") || "_"] ??= issue.message;
    return new AppError("VALIDATION", "Some fields are invalid", fields);
  }
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
    return new AppError("CONFLICT", "That value already exists");
  }
  console.error(e);
  return new AppError("INTERNAL", "Something went wrong");
}
