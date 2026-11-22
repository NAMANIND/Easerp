"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api, ApiError } from "@/shared/api-client";
import { Button } from "@/ui/primitives/button";
import { Field, Input } from "@/ui/primitives/input";

function Form() {
  const router = useRouter();
  const token = useSearchParams().get("token") ?? "";
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.post("/api/v1/auth/accept-invite", { token, name, password });
      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.fields?.password ?? err.message : "Could not accept the invite");
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Set up your account</h1>
        <p className="mt-1 text-muted">You were invited to Easerp.</p>
      </div>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Your name"><Input value={name} onChange={(e) => setName(e.target.value)} required autoFocus /></Field>
        <Field label="Choose a password"><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} required /></Field>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <Button full disabled={busy || !token}>{busy ? "Creating…" : "Create account"}</Button>
      </form>
    </main>
  );
}

export default function AcceptInvitePage() {
  return <Suspense><Form /></Suspense>;
}
