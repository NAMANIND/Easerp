import { TabBar } from "@/ui/mobile/tab-bar";
import { ShareHost } from "@/features/share/share-host";
import { AccessGuard } from "@/ui/access-guard";
import { ScrollShell } from "@/ui/mobile/scroll-shell";
import { Toaster } from "@/ui/mobile/toast";

/** Mobile shell: single column, tab bar with a raised New entry button. Pages render their own AppBar. */
export default function MobileLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex h-dvh max-w-md flex-col overflow-hidden bg-bg">
      <ScrollShell><div className="page-enter"><AccessGuard>{children}</AccessGuard></div></ScrollShell>
      <TabBar />
      <Toaster />
      <ShareHost />
    </div>
  );
}
