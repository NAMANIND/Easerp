"use client";
import { useAccountForm } from "@/features/account/use-account-form";
import { useMe } from "@/shared/use-me";
import { DField, DInput } from "@/ui/desktop/controls";
import { PageHeader, Panel } from "@/ui/desktop/page";
import { Button } from "@/ui/primitives/button";

export default function AccountPage() {
  const { data: me } = useMe();
  const f = useAccountForm();
  return (
    <>
      <PageHeader title="Account" description="Your sign-in details and password." />
      <div className="grid max-w-4xl gap-6 lg:grid-cols-2">
        <Panel title="You">
          <dl className="divide-y divide-border text-sm">
            <div className="flex justify-between px-5 py-3"><dt className="text-muted">Name</dt><dd className="font-medium">{me?.user.name}</dd></div>
            <div className="flex justify-between px-5 py-3"><dt className="text-muted">Email</dt><dd className="font-medium">{me?.user.email ?? "—"}</dd></div>
            <div className="flex justify-between px-5 py-3"><dt className="text-muted">Phone</dt><dd className="font-medium">{me?.user.phone ?? "—"}</dd></div>
            <div className="flex justify-between px-5 py-3"><dt className="text-muted">Business</dt><dd className="font-medium">{me?.org.name}</dd></div>
          </dl>
          <div className="border-t border-border p-5">
            <Button type="button" variant="outline" size="sm" onClick={f.signOutOthers}>Sign out of other devices</Button>
          </div>
        </Panel>
        <Panel title="Change password">
          <form className="space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); void f.changePassword(); }}>
            <DField label="Current password" error={f.errors.current}><DInput type="password" value={f.current} onChange={(e) => f.setCurrent(e.target.value)} autoComplete="current-password" /></DField>
            <DField label="New password" hint="At least 8 characters" error={f.errors.next}><DInput type="password" value={f.next} onChange={(e) => f.setNext(e.target.value)} autoComplete="new-password" /></DField>
            <DField label="Repeat new password" error={f.errors.again}><DInput type="password" value={f.again} onChange={(e) => f.setAgain(e.target.value)} autoComplete="new-password" /></DField>
            <Button size="sm" disabled={!f.valid || f.busy}>{f.busy ? "Saving…" : "Change password"}</Button>
            <p className="text-xs text-muted">Changing your password signs you out of every other device.</p>
          </form>
        </Panel>
      </div>
    </>
  );
}
