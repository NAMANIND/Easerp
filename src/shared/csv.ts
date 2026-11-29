import { api } from "./api-client";

const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;

/** CSV text Excel opens correctly (UTF-8 marker, Windows line ends). */
export const csvText = (header: string[], rows: (string | number)[][]) => "﻿" + [header, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");

/** Hand a text file to the browser as a download (works on phones too). */
export function saveBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
export const saveCsv = (name: string, header: string[], rows: (string | number)[][]) => saveBlob(name, new Blob([csvText(header, rows)], { type: "text/csv;charset=utf-8" }));

/** Every row of a cursor-paged list (for exports). Capped so it can never run away. */
export async function fetchAllPages<T>(path: (cursor?: string) => string, cap = 5000): Promise<T[]> {
  const rows: T[] = [];
  let cursor: string | undefined;
  do {
    const page = await api.list<T>(path(cursor));
    rows.push(...page.items);
    cursor = page.nextCursor ?? undefined;
  } while (cursor && rows.length < cap);
  return rows;
}
