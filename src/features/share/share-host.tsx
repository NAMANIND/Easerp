"use client";
import { useEffect, useState } from "react";
import { Copy, Link2, Mail, MessageCircle, Share2, X } from "lucide-react";
import { mailtoUrl, whatsappUrl } from "@/shared/phone";
import { ApiError } from "@/shared/api-client";
import { toast } from "@/ui/mobile/toast";
import { closeShare, useShareStore, type ShareContent, type ShareRequest } from "./store";

/** The share menu: WhatsApp, Email, Copy and the device's own share sheet. Mounted once in each app shell. */
export function ShareHost() {
  const { open, request } = useShareStore();
  if (!open || !request) return null;
  return <ShareMenu key={request.title + (request.text ?? "")} request={request} />;
}

function ShareMenu({ request }: { request: ShareRequest }) {
  const [content, setContent] = useState<ShareContent | null>(request.prepare ? null : { title: request.title, text: request.text ?? "", url: request.url, phone: request.phone, subject: request.subject });
  const [error, setError] = useState("");

  useEffect(() => {
    if (!request.prepare) return;
    let live = true;
    request.prepare().then((c) => live && setContent({ title: request.title, text: c.text ?? request.text ?? "", url: c.url ?? request.url, phone: c.phone ?? request.phone, subject: c.subject ?? request.subject }))
      .catch((e) => live && setError(e instanceof ApiError ? e.message : "Could not create the link"));
    return () => { live = false; };
  }, [request]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeShare();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const full = content ? (content.url && !content.text.includes(content.url) ? `${content.text}\n${content.url}` : content.text) : "";
  const canNative = typeof navigator !== "undefined" && !!navigator.share;
  const done = (msg: string) => { toast(msg); closeShare(); };

  const actions = content ? [
    { key: "wa", label: "WhatsApp", icon: MessageCircle, tone: "bg-[#25D366] text-white", run: () => { window.open(whatsappUrl(full, content.phone), "_blank", "noopener"); closeShare(); } },
    { key: "mail", label: "Email", icon: Mail, tone: "bg-brand-soft text-brand", run: () => { window.location.href = mailtoUrl(content.subject ?? content.title, full); closeShare(); } },
    { key: "copy", label: content.url ? "Copy link" : "Copy", icon: content.url ? Link2 : Copy, tone: "bg-surface text-ink", run: async () => { try { await navigator.clipboard.writeText(content.url ?? full); done(content.url ? "Link copied" : "Copied"); } catch { toast("Could not copy", { tone: "error" }); } } },
    ...(canNative ? [{ key: "more", label: "More…", icon: Share2, tone: "bg-surface text-ink", run: async () => { try { await navigator.share({ title: content.title, text: content.text, url: content.url }); closeShare(); } catch { /* cancelled */ } } }] : []),
  ] : [];

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-black/40" onClick={closeShare} />
      <div role="dialog" aria-modal="true" aria-label="Share" className="relative w-full rounded-t-3xl bg-bg p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:max-w-sm sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">Share {request.title}</h2><button onClick={closeShare} aria-label="Close" className="grid size-8 place-items-center rounded-full text-muted hover:bg-surface"><X size={18} /></button></div>
        {error ? <p role="alert" className="py-6 text-center text-sm text-danger">{error}</p> : !content ? <p className="py-6 text-center text-sm text-muted">Making the link…</p> : (
          <>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-2">
              {actions.map(({ key, label, icon: Icon, tone, run }) => (
                <button key={key} onClick={run} className="flex flex-col items-center gap-2 rounded-xl p-3 text-xs font-medium transition hover:bg-surface active:scale-95 sm:flex-row sm:gap-3 sm:text-sm">
                  <span className={`grid size-12 place-items-center rounded-full ${tone}`}><Icon size={22} /></span>{label}
                </button>
              ))}
            </div>
            {content.url && <p className="mt-3 break-all rounded-lg bg-surface px-3 py-2 text-xs text-muted">{content.url}</p>}
            {content.phone && <p className="mt-2 text-xs text-muted">WhatsApp opens a chat with {content.phone}.</p>}
          </>
        )}
      </div>
    </div>
  );
}
