"use client";
import { useMe } from "@/shared/use-me";

/** Renders its children only when the signed-in person has the permission (any one of them if you pass several). */
export function Can({ p, children }: { p: string | string[]; children: React.ReactNode }) {
  const { can } = useMe();
  return (Array.isArray(p) ? p : [p]).some(can) ? <>{children}</> : null;
}
