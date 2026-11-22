"use client";
import { ErrorView } from "@/ui/error-view";

export default function MobileError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorView error={error} retry={retry} compact />;
}
