"use client";
import { useAccountForm } from "@/features/account/use-account-form";
import { useMe } from "@/shared/use-me";
import { AppBar } from "@/ui/mobile/app-bar";
import { Avatar, Row, Section } from "@/ui/mobile/list";
import { Button } from "@/ui/primitives/button";
import { Field, Input } from "@/ui/primitives/input";

export default function AccountPage() {
  const { data: me } = useMe();
  const f = useAccountForm();
  return (
    <>
      <AppBar back title="Account" />
      <main className="space-y-6 pb-10">
        <Section>
          <Row chevron={false} leading={<Avatar name={me?.user.name ?? "?"} />} title={me?.user.name ?? "…"} subtitle={me?.user.email ?? me?.user.phone ?? undefined} />
        </Section>
        <form className="space-y-4 px-4" onSubmit={(e) => { e.preventDefault(); void f.changePassword(); }}>
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Change password</h2>
          <Field label="Current password" error={f.errors.current}><Input type="password" value={f.current} onChange={(e) => f.setCurrent(e.target.value)} autoComplete="current-password" /></Field>
          <Field label="New password" error={f.errors.next}><Input type="password" value={f.next} onChange={(e) => f.setNext(e.target.value)} autoComplete="new-password" minLength={8} /></Field>
          <Field label="Repeat new password" error={f.errors.again}><Input type="password" value={f.again} onChange={(e) => f.setAgain(e.target.value)} autoComplete="new-password" /></Field>
          <Button full disabled={!f.valid || f.busy}>{f.busy ? "Saving…" : "Change password"}</Button>
          <p className="text-xs text-muted">Changing your password signs you out of every other device.</p>
        </form>
        <div className="px-4">
          <Button type="button" full variant="outline" onClick={f.signOutOthers}>Sign out of other devices</Button>
        </div>
      </main>
    </>
  );
}
