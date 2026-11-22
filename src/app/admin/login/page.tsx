"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/shared/api-client";
import { Button } from "@/ui/primitives/button";
import { DField, DInput } from "@/ui/desktop/controls";

export default function AdminLogin() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.post("/api/admin/auth/login", { email, password });
      router.replace("/admin");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not sign in");
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-surface/60 px-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-5 rounded-2xl border border-border bg-bg p-8 shadow-sm">
        <div>
          <span className="mb-4 grid size-11 place-items-center rounded-xl bg-brand text-xl font-bold text-brand-ink">E</span>
          <h1 className="text-xl font-semibold tracking-tight">Super admin</h1>
          <p className="mt-1 text-sm text-muted">Platform staff only.</p>
        </div>
        <DField label="Email"><DInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" autoFocus required /></DField>
        <DField label="Password"><DInput type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required /></DField>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <Button full disabled={busy}>{busy ? "Signing in…" : "Sign in"}</Button>
      </form>
    </main>
  );
}
