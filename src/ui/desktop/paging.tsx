"use client";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { api, type Paged } from "@/shared/api-client";
import { Button } from "@/ui/primitives/button";

/**
 * Cursor-paged list for desktop tables. `path(cursor)` builds the URL for one page.
 * Put the list name FIRST in `key` (e.g. ["customers", "pages", filters]) so the shared mutation invalidations still refresh it.
 */
export function useCursorList<T>(key: unknown[], path: (cursor?: string) => string) {
  const q = useInfiniteQuery({
    queryKey: key,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => api.list<T>(path(pageParam)),
    getNextPageParam: (last: Paged<T>) => last.nextCursor ?? undefined,
  });
  const items = useMemo(() => q.data?.pages.flatMap((p) => p.items), [q.data]);
  return { items, isLoading: q.isLoading, hasMore: !!q.hasNextPage, fetchingMore: q.isFetchingNextPage, loadMore: () => void q.fetchNextPage() };
}

/** Footer for a paged table: how many rows are loaded, and a Load more button while there are more. */
export function LoadMore({ count, hasMore, loading, onMore }: { count: number; hasMore: boolean; loading: boolean; onMore: () => void }) {
  if (count === 0) return null;
  return (
    <div className="flex items-center justify-between border-t border-border px-5 py-3 text-xs text-muted">
      <span>{hasMore ? `Showing the first ${count}` : `All ${count} shown`}</span>
      {hasMore && <Button size="sm" variant="outline" disabled={loading} onClick={onMore}>{loading ? "Loading…" : "Load more"}</Button>}
    </div>
  );
}

/** Build a query string, skipping empty values. */
export const qs = (p: Record<string, string | undefined>) => new URLSearchParams(Object.entries(p).filter(([, v]) => v) as [string, string][]).toString();
