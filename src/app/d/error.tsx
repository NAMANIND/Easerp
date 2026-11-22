"use client";
import { ErrorView } from "@/ui/error-view";

export default function DesktopError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorView error={error} retry={retry} />;
}
