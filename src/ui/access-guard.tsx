"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Lock } from "lucide-react";
import { canOpen } from "@/shared/access";
import { useMe } from "@/shared/use-me";

/** Shows a plain "no access" message instead of a page the signed-in person's role does not allow. */
export function AccessGuard({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { data: me, can } = useMe();
  if (me && !canOpen(path, can)) {
    return (
      <div className="mx-auto grid max-w-sm place-items-center gap-3 px-6 py-24 text-center">
        <span className="grid size-12 place-items-center rounded-full bg-surface text-muted"><Lock size={22} /></span>
        <h1 className="text-lg font-semibold">You don&apos;t have access to this</h1>
        <p className="text-sm text-muted">Your role ({me.firm.roleName}) does not include this part. Ask the owner of the firm if you need it.</p>
        <Link href="/" className="text-sm font-medium text-brand">Back to home</Link>
      </div>
    );
  }
  return <>{children}</>;
}
