"use client";
import { Suspense, useEffect, useState } from "react";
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
  const [info, setInfo] = useState<{ business: string; role: string; contact: string | null; existingAccount: boolean; existingName: string | null } | null>(null);
  const [failed, setFailed] = useState(false);
  const bad = !token || failed;
  useEffect(() => {
    if (!token) return;
    api.get<NonNullable<typeof info>>(`/api/v1/auth/invite-info?token=${encodeURIComponent(token)}`).then(setInfo).catch(() => setFailed(true));
  }, [token]);
  const existing = !!info?.existingAccount;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.post("/api/v1/auth/accept-invite", { token, ...(existing ? {} : { name }), password });
      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.fields?.password ?? err.message : "Could not accept the invite");
      setBusy(false);
    }
  }

  if (bad) return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-3 px-6">
      <h1 className="text-2xl font-semibold tracking-tight">This invite is not valid</h1>
      <p className="text-muted">It may have expired, been used, or been deleted. Ask the owner to send you a new one.</p>
    </main>
  );
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">{existing ? "Sign in to join" : "Set up your account"}</h1>
        <p className="mt-1 text-muted">
          {!info ? "Checking your invite…" : existing
            ? `You were invited to ${info.business} as ${info.role}. You already have an Easerp login${info.existingName ? `, ${info.existingName}` : ""}: enter your current password to join.`
            : `You were invited to ${info.business} as ${info.role}.`}
        </p>
      </div>
      <form onSubmit={submit} className="space-y-4">
        {info && !existing && <Field label="Your name"><Input value={name} onChange={(e) => setName(e.target.value)} required autoFocus /></Field>}
        {info && <Field label={existing ? "Your password" : "Choose a password"}><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={existing ? "current-password" : "new-password"} minLength={existing ? undefined : 8} required autoFocus={existing} /></Field>}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <Button full disabled={busy || !token || !info}>{busy ? "Please wait…" : existing ? "Join" : "Create account"}</Button>
      </form>
    </main>
  );
}

export default function AcceptInvitePage() {
  return <Suspense><Form /></Suspense>;
}
