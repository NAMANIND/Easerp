import { ViewSwitch } from "@/ui/mobile/view-switch";

/** Fallback for a desktop URL that has no desktop page yet. */
export default function NotOnDesktopYet() {
  return (
    <div className="mx-auto max-w-md space-y-4 py-24 text-center">
      <h1 className="text-xl font-semibold">This page isn&apos;t on desktop yet</h1>
      <p className="text-sm text-muted">You can open it in the mobile view for now.</p>
      <ViewSwitch to="mobile" />
    </div>
  );
}
