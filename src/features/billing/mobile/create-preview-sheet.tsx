"use client";
import { useQuery } from "@tanstack/react-query";
import { api, ApiError } from "@/shared/api-client";
import { PdfPreview } from "@/features/billing/pdf-preview";
import { Button } from "@/ui/primitives/button";
import { Sheet } from "@/ui/primitives/sheet";

interface Preview {
  customer: { name: string; gstin: string | null }; supplier: { name: string; gstin: string | null };
  taxMode: "NONE" | "CGST_SGST" | "IGST"; rule: string;
  lines: { description: string; qty: string; unit: string; rate: string; hsn: string | null; gstRate: number; taxable: string; tax: string; amount: string }[];
  subtotal: string; discountAmt: string; taxableValue: string; cgst: string; sgst: string; igst: string; roundOff: string; total: string; amountInWords: string;
}

/** The real bill PDF, drawn by the server from what you entered. Nothing is saved until "Create bill". */
export function BillPreviewSheet({ open, onClose, body, type, onConfirm, pending }: {
  open: boolean; onClose: () => void; body: Record<string, unknown> | null; type: "GST_INVOICE" | "SIMPLE"; onConfirm: () => void; pending: boolean;
}) {
  const { data: p, error, isLoading } = useQuery({
    queryKey: ["bill-preview", body],
    queryFn: () => api.post<Preview>("/api/v1/bills/preview", body),
    enabled: open && !!body,
    staleTime: 0,
    retry: false,
  });
  const gst = type === "GST_INVOICE";
  return (
    <Sheet open={open} onClose={onClose} title="Preview">
      <div className="space-y-4">
        {isLoading && <div className="h-64 animate-pulse rounded-xl bg-surface" />}
        {error && <p role="alert" className="rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger">{error instanceof ApiError ? error.message : "Could not prepare the preview"}</p>}
        {p && <PdfPreview url="/api/v1/bills/preview-pdf" body={body} debounceMs={0} />}
        {p && <p className="text-center text-xs text-muted">This is the exact bill that will print and download. The number is given when you create it.</p>}
        <Button full size="lg" disabled={!p || pending} onClick={onConfirm}>{pending ? "Creating…" : "Create bill"}</Button>
        <button onClick={onClose} className="w-full py-2 text-sm font-semibold text-muted">Back and edit</button>
      </div>
    </Sheet>
  );
}
