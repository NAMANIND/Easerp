import QRCode from "qrcode";

/** Paise to the "1234.50" form UPI expects. */
export const upiAmount = (paise: bigint) => `${paise / 100n}.${String(paise % 100n).padStart(2, "0")}`;

/**
 * The link a UPI app opens: pay this VPA this amount. Scanning the QR of it opens GPay, PhonePe, Paytm etc. with the
 * payee, amount and note already filled in. Returns null for something that is not a UPI ID or a zero amount.
 */
export function upiPayUrl(o: { vpa: string; name: string; paise: bigint; note?: string }): string | null {
  const vpa = o.vpa.trim();
  if (!/^[\w.\-+]{2,256}@[a-zA-Z][a-zA-Z0-9.\-]{1,63}$/.test(vpa) || o.paise <= 0n) return null;
  const q = [`pa=${vpa}`, `pn=${encodeURIComponent(o.name.trim().slice(0, 60) || "Payee")}`, `am=${upiAmount(o.paise)}`, "cu=INR"];
  if (o.note?.trim()) q.push(`tn=${encodeURIComponent(o.note.trim().slice(0, 40))}`);
  return `upi://pay?${q.join("&")}`;
}

/** A PNG QR code for a link, ready to embed in the PDF. */
export const qrPng = (text: string) => QRCode.toBuffer(text, { type: "png", margin: 1, width: 240, errorCorrectionLevel: "M" });
