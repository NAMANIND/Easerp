import { ViewSwitch } from "@/ui/mobile/view-switch";

/** Desktop app placeholder: the desktop dashboard is built after the mobile app. */
export default function DesktopComingSoon() {
  return (
    <main className="mx-auto max-w-md space-y-4 p-10 text-center">
      <h1 className="text-2xl font-semibold">Desktop dashboard is coming</h1>
      <p className="text-muted">For now, use the mobile view.</p>
      <ViewSwitch to="mobile" />
    </main>
  );
}
