"use client";
import { useRef, useState } from "react";
import { Camera, ImagePlus, Loader2, Trash2, Upload } from "lucide-react";
import { cn } from "@/ui/cn";
import { Button } from "@/ui/primitives/button";
import { AttachmentThumb } from "./attachment-thumb";
import { FILE_ACCEPT, useUpload, type UploadPurpose } from "./upload";

interface Props {
  /** The saved attachment id, or null when nothing is attached. */
  value: string | null;
  onChange: (id: string | null) => void;
  purpose: UploadPurpose;
  label: string;
  hint?: string;
  /** "phone": Camera + Gallery buttons. "desktop": one button and drag and drop. */
  variant?: "phone" | "desktop";
  disabled?: boolean;
}

/**
 * Bill and challan photos need cloud storage (STORAGE_DRIVER=s3, e.g. Cloudflare R2), because a deployed server's own
 * disk is wiped. Set NEXT_PUBLIC_PHOTOS=off to hide them again, e.g. on a deployment that has no bucket yet.
 *
 * The company logo upload is hidden for now (a logo already saved still prints on bills). Remove "logo" from
 * photosHidden below to bring the button back.
 */
export const BILL_PHOTOS_ENABLED = process.env.NEXT_PUBLIC_PHOTOS !== "off";
export const photosHidden = (purpose: UploadPurpose) => purpose === "logo" || (!BILL_PHOTOS_ENABLED && (purpose === "expense" || purpose === "receipt" || purpose === "challan"));

/** Add, replace or remove one attached photo. Uploads at once and hands back the attachment id. */
export function PhotoField(props: Props) {
  return photosHidden(props.purpose) ? null : <PhotoFieldInner {...props} />;
}

function PhotoFieldInner({ value, onChange, purpose, label, hint, variant = "phone", disabled }: Props) {
  const { upload, busy } = useUpload(purpose);
  const picker = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  // Logo and signature are drawn on the PDF, which only embeds JPG and PNG. Bill files may also be any image, a PDF or a Word file.
  const accept = purpose === "logo" || purpose === "signature" ? "image/png,image/jpeg" : FILE_ACCEPT;

  async function take(file: File | undefined) {
    if (!file) return;
    const done = await upload(file);
    if (done) onChange(done.id);
  }
  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => { void take(e.target.files?.[0]); e.target.value = ""; };

  return (
    <div className="space-y-2">
      <p className={cn("font-medium", variant === "phone" ? "text-sm text-muted" : "text-sm text-ink")}>{label}</p>

      {value ? (
        <div className="flex items-center gap-3">
          <AttachmentThumb id={value} alt={label} className="size-20 shrink-0" />
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" disabled={disabled || busy} onClick={() => picker.current?.click()}>{busy ? <Loader2 size={15} className="animate-spin" /> : null}Replace</Button>
            <Button type="button" size="sm" variant="ghost" disabled={disabled || busy} onClick={() => onChange(null)}><Trash2 size={15} />Remove</Button>
          </div>
        </div>
      ) : variant === "phone" ? (
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" disabled={disabled || busy} onClick={() => camera.current?.click()}>{busy ? <Loader2 size={18} className="animate-spin" /> : <Camera size={18} />}Camera</Button>
          <Button type="button" variant="outline" disabled={disabled || busy} onClick={() => picker.current?.click()}><ImagePlus size={18} />Gallery</Button>
        </div>
      ) : (
        <div
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); if (!disabled) void take(e.dataTransfer.files?.[0]); }}
          className={cn("flex items-center justify-between gap-3 rounded-lg border border-dashed px-4 py-3 text-sm", drag ? "border-brand bg-brand-soft" : "border-border")}
        >
          <span className="text-muted">{busy ? "Uploading…" : "Drop a file here, or"}</span>
          <Button type="button" size="sm" variant="outline" disabled={disabled || busy} onClick={() => picker.current?.click()}>{busy ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}Choose file</Button>
        </div>
      )}

      {hint && <p className="text-xs text-muted">{hint}</p>}
      <input ref={picker} type="file" accept={accept} className="hidden" onChange={onPick} aria-label={`${label}: choose a file`} />
      {/* capture opens the phone camera directly; only used by the phone variant */}
      <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" onChange={onPick} aria-label={`${label}: take a photo`} />
    </div>
  );
}
