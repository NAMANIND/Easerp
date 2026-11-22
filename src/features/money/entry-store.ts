"use client";
import { useSyncExternalStore } from "react";

/**
 * Tiny shared store for the New entry sheet, so any screen can open it ("Spend from this fund")
 * without owning the sheet. The tab bar renders the sheet and reads this store.
 */
export interface EntryRequest {
  /** Open on Money out with this fund (its money-in txn id) preselected in Paid from > Choose. */
  fundTxnId?: string;
}
interface State { open: boolean; request: EntryRequest | null }

let state: State = { open: false, request: null };
const listeners = new Set<() => void>();
const set = (next: State) => { state = next; listeners.forEach((l) => l()); };

export const openEntry = (request: EntryRequest | null = null) => set({ open: true, request });
export const closeEntry = () => set({ open: false, request: null });

export function useEntryStore() {
  return useSyncExternalStore((cb) => (listeners.add(cb), () => listeners.delete(cb)), () => state, () => state);
}
