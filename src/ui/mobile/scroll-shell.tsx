"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/**
 * The phone app is one fixed-height screen: the page itself never scrolls, so the browser's address bar never
 * collapses and the viewport never changes size as you move between screens. Only this area scrolls (when a
 * screen is longer than the space), while the title bar sticks to its top and the tab bar stays below it.
 */
export function ScrollShell({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const path = usePathname();
  useEffect(() => { ref.current?.scrollTo({ top: 0 }); }, [path]); // a new screen starts at the top
  return <div ref={ref} className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-28">{children}</div>;
}
