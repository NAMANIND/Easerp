import { checkGstin, STATE_CODES } from "./gst";

/** A delivery address that differs from the buyer. null on a bill means "same as buyer". */
export interface ShipTo { name: string; address?: string | null; gstin?: string | null; stateCode?: string | null }

/** The ship-to block of the bill form. */
export interface ShipToForm { same: boolean; name: string; address: string; gstin: string; stateCode: string }

/** Form state from a saved bill (no snapshot = same as buyer). */
export const shipToForm = (snap: ShipTo | null | undefined): ShipToForm => ({
  same: !snap, name: snap?.name ?? "", address: snap?.address ?? "", gstin: snap?.gstin ?? "", stateCode: snap?.stateCode ?? "",
});

/** What to send to the API: null when it is the same as the buyer, else the cleaned address (state filled from a valid GSTIN). */
export function shipToPayload(f: ShipToForm): ShipTo | null {
  if (f.same) return null;
  const gstin = f.gstin.trim().toUpperCase();
  const g = gstin ? checkGstin(gstin) : null;
  return {
    name: f.name.trim(),
    address: f.address.trim() || null,
    gstin: gstin || null,
    stateCode: f.stateCode || (g?.valid ? g.stateCode : null),
  };
}

/** A message when the ship-to cannot be saved, else null. Used by the form and by the server. */
export function shipToProblem(s: ShipTo | null | undefined): string | null {
  if (!s) return null;
  if (!s.name.trim()) return "Give the delivery name";
  if (s.gstin) {
    const g = checkGstin(s.gstin.toUpperCase());
    if (!g.valid) return `Delivery GSTIN: ${g.reason}`;
  }
  if (s.stateCode && !STATE_CODES[s.stateCode]) return "Unknown delivery state";
  return null;
}
