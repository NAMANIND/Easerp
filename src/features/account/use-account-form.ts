"use client";
import { useState } from "react";
import { api, ApiError } from "@/shared/api-client";
import { toast } from "@/ui/mobile/toast";

/** Shared logic for the Account screens on mobile and desktop: change password and sign out other devices. */
export function useAccountForm() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<{ current?: string; next?: string; again?: string }>({});

  const valid = current.length > 0 && next.length >= 8 && next === again;

  async function changePassword() {
    const e: typeof errors = {};
    if (next.length < 8) e.next = "At least 8 characters";
    if (next !== again) e.again = "Does not match";
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const r = await api.post<{ signedOutElsewhere: number }>("/api/v1/auth/change-password", { currentPassword: current, newPassword: next });
      toast(r.signedOutElsewhere ? `Password changed. Signed out of ${r.signedOutElsewhere} other device${r.signedOutElsewhere === 1 ? "" : "s"}.` : "Password changed");
      setCurrent(""); setNext(""); setAgain("");
    } catch (err) {
      if (err instanceof ApiError && err.fields?.currentPassword) setErrors({ current: err.fields.currentPassword });
      else if (err instanceof ApiError && err.fields?.newPassword) setErrors({ next: err.fields.newPassword });
      else toast(err instanceof ApiError ? err.message : "Could not change the password", { tone: "error" });
    }
    setBusy(false);
  }

  async function signOutOthers() {
    try {
      const r = await api.post<{ signedOutElsewhere: number }>("/api/v1/auth/sign-out-others");
      toast(r.signedOutElsewhere ? `Signed out of ${r.signedOutElsewhere} other device${r.signedOutElsewhere === 1 ? "" : "s"}` : "No other devices were signed in");
    } catch (err) {
      toast(err instanceof ApiError ? err.message : "Could not sign out other devices", { tone: "error" });
    }
  }

  return { current, setCurrent, next, setNext, again, setAgain, busy, errors, valid, changePassword, signOutOthers };
}
