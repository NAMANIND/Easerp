import { z } from "zod";

/** Standard list query: ?limit=25&cursor=<id>. Spread into any list endpoint's query schema. */
export const pageQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().optional(),
});
export type PageQuery = z.infer<typeof pageQuery>;

/** Turn `findMany({ take: limit + 1, cursor })` rows into { items, nextCursor }. */
export function paginate<T extends { id: string }>(rows: T[], limit: number) {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return { items, nextCursor: hasMore ? items[items.length - 1]!.id : null };
}

/** Prisma args for cursor pagination. */
export const pageArgs = ({ limit, cursor }: PageQuery) => ({
  take: limit + 1,
  ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
});
