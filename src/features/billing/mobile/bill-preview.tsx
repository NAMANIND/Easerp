/** The fields of a saved bill that the mobile bill screen reads. (The bill preview itself is the real PDF: see pdf-preview.tsx.) */
export interface PreviewBill {
  number: string; type: "GST_INVOICE" | "SIMPLE"; templateKey: string; accentColor: string; taxMode: string;
  supplierSnapshot: { name: string; address?: string | null; gstin?: string | null; logoId?: string | null; signatureId?: string | null };
  buyerSnapshot: { name: string; address?: string | null; gstin?: string | null };
  shipToSnapshot?: { name: string; address?: string | null; gstin?: string | null } | null;
  date: string; total: string; subtotal: string; cgst: string; sgst: string; igst: string;
  items: { id: string; description: string; qty: string; unit: string; amount: string }[];
}
