"use client";
import { LogoMark } from "@/ui/logo";
import { useState } from "react";
import Link from "next/link";
import { Building2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/shared/api-client";
import { Button } from "@/ui/primitives/button";
import { Field, Input } from "@/ui/primitives/input";

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [choose, setChoose] = useState<{ id: string; name: string }[] | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await api.post<{ activeOrgId: string; orgs: { id: string; name: string }[] }>("/api/v1/auth/login", { identifier, password });
      if (r.orgs.length > 1) { setChoose(r.orgs); setBusy(false); return; } // one login, several businesses: ask which to open
      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not sign in");
      setBusy(false);
    }
  }

  async function open(orgId: string) {
    setBusy(true);
    try { await api.post("/api/v1/switch-org", { orgId }); router.replace("/"); router.refresh(); }
    catch (err) { setError(err instanceof ApiError ? err.message : "Could not open that business"); setBusy(false); }
  }

  if (choose) return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-6">
      <div>
        <LogoMark size={52} className="mb-4" />
        <h1 className="text-3xl font-semibold tracking-tight">Choose a business</h1>
        <p className="mt-1 text-muted">You belong to more than one. You can switch any time from the top of Home.</p>
      </div>
      <ul className="space-y-2">
        {choose.map((o) => (
          <li key={o.id}><button disabled={busy} onClick={() => void open(o.id)} className="flex w-full items-center gap-3 rounded-card border border-border bg-bg p-4 text-left transition active:bg-surface disabled:opacity-60">
            <span className="grid size-11 place-items-center rounded-xl bg-brand-soft text-brand"><Building2 size={22} /></span>
            <span className="flex-1 font-semibold">{o.name}</span>
          </button></li>
        ))}
      </ul>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </main>
  );

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-6">
      <div>
        <LogoMark size={52} className="mb-4" />
        <h1 className="text-3xl font-semibold tracking-tight">Welcome back</h1>
        <p className="mt-1 text-muted">Sign in to your business.</p>
      </div>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email or phone">
          <Input value={identifier} onChange={(e) => setIdentifier(e.target.value)} autoComplete="username" autoFocus required />
        </Field>
        <Field label="Password">
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </Field>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <Button full disabled={busy}>{busy ? "Signing in…" : "Sign in"}</Button>
        <Link href="/forgot-password" className="block text-center text-sm font-medium text-brand">Forgot password?</Link>
      </form>
    </main>
  );
}
