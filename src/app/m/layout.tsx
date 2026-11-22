import { TabBar } from "@/ui/mobile/tab-bar";
import { ShareHost } from "@/features/share/share-host";
import { Toaster } from "@/ui/mobile/toast";

/** Mobile shell: single column, tab bar with a raised New entry button. Pages render their own AppBar. */
export default function MobileLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto min-h-dvh max-w-md bg-bg pb-28">
      <div className="page-enter">{children}</div>
      <TabBar />
      <Toaster />
      <ShareHost />
    </div>
  );
}
