import { DesktopShell } from "@/ui/desktop/shell";

/** Desktop client shell: sidebar, top bar, New entry dialog. Pages render their own PageHeader. */
export default function DesktopLayout({ children }: { children: React.ReactNode }) {
  return <DesktopShell>{children}</DesktopShell>;
}
