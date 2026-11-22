"use client";
import "./globals.css";
import { ErrorView } from "@/ui/error-view";

/** Last-resort boundary: replaces the whole document, so it brings its own html and body. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-bg text-ink"><ErrorView error={error} retry={retry} /></body>
    </html>
  );
}
