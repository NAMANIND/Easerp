"use client";
import { useSyncExternalStore } from "react";

/**
 * Anything can be shared by calling openShare(). The one <ShareHost/> in each app shell shows the same menu
 * (WhatsApp, Email, Copy, system share), so every screen gets a consistent Share button.
 */
export interface ShareContent { title: string; text: string; url?: string; phone?: string | null; subject?: string }
export interface ShareRequest extends Partial<ShareContent> {
  title: string;
  /** For things that need a link made first (a bill). Runs when the menu opens; its result fills in the content. */
  prepare?: () => Promise<Partial<ShareContent>>;
}
interface State { open: boolean; request: ShareRequest | null }

let state: State = { open: false, request: null };
const listeners = new Set<() => void>();
const set = (s: State) => { state = s; listeners.forEach((l) => l()); };

export const openShare = (request: ShareRequest) => set({ open: true, request });
export const closeShare = () => set({ open: false, request: null });
export const useShareStore = () => useSyncExternalStore((cb) => (listeners.add(cb), () => listeners.delete(cb)), () => state, () => state);
