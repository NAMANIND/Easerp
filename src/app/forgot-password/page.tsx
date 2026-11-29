import Link from "next/link";
import { LogoMark } from "@/ui/logo";

/**
 * Easerp has no email or SMS service yet, so a forgotten password cannot be sent to a person. The people who can set a
 * new one are the owner of their business, and Easerp support for owners.
 */
export default function ForgotPasswordPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-6">
      <div>
        <LogoMark size={52} className="mb-4" />
        <h1 className="text-3xl font-semibold tracking-tight">Forgot your password?</h1>
        <p className="mt-1 text-muted">We cannot email or text a reset link yet. Someone sets a new one for you:</p>
      </div>
      <div className="space-y-3 text-sm">
        <div className="rounded-card border border-border p-4">
          <p className="font-semibold">If you work for a business</p>
          <p className="mt-1 text-muted">Ask the owner. They open <b>Settings → Team</b>, tap your name and choose <b>Reset password</b>. You sign in with the new password they give you, then change it.</p>
        </div>
        <div className="rounded-card border border-border p-4">
          <p className="font-semibold">If you are the owner</p>
          <p className="mt-1 text-muted">Contact Easerp support. They set a new password after checking it is you.</p>
        </div>
        <div className="rounded-card border border-border p-4">
          <p className="font-semibold">In more than one business?</p>
          <p className="mt-1 text-muted">One login covers all of them, so only Easerp support can reset it. An owner of one business cannot change it for you.</p>
        </div>
      </div>
      <Link href="/login" className="text-center text-sm font-semibold text-brand">Back to sign in</Link>
    </main>
  );
}
