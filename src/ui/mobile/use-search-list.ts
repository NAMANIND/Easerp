import { useState } from "react";
import { useDebounced } from "@/shared/use-debounced";

/**
 * Search for a drop-down, cheaply. The whole list is loaded once and cached (React Query). While it fits in one page
 * the typed text is matched against that list right here, so typing never calls the server. Only a list too long to
 * load whole (a full page came back) is searched on the server, and then only after typing pauses.
 *
 * `useList(q)` must be a React Query hook that keeps previous data while a new search loads.
 */
export function useSearchList<T>(useList: (q: string) => { data: T[] | undefined; isLoading: boolean; isFetching: boolean }, pageSize = 100, ms = 250) {
  const [q, setQ] = useState("");
  const base = useList("");
  const truncated = (base.data?.length ?? 0) >= pageSize;
  // When not truncated this is the same query as `base`, so no second request is made.
  const debounced = useDebounced(q.trim(), ms);
  const remote = useList(truncated ? debounced : "");
  return {
    items: truncated ? (remote.data ?? base.data) : base.data,
    loading: base.isLoading || (truncated && remote.isFetching && !remote.data),
    /** Only given when the server has to do the searching; otherwise the drop-down filters the loaded list itself. */
    onQuery: truncated ? setQ : undefined,
  };
}
