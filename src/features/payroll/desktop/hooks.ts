"use client";
import { qs, useCursorList } from "@/ui/desktop/paging";
import type { WorkerListItem } from "../types";

/** Workers with "Load more" paging (desktop table). */
export const useWorkerPages = (o: { q: string; filter: string; siteId?: string }) =>
  useCursorList<WorkerListItem>(["workers", "pages", o], (cursor) => `/api/v1/workers?${qs({ filter: o.filter, limit: "50", q: o.q, siteId: o.siteId, cursor })}`);
