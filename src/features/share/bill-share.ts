import { api } from "@/shared/api-client";
import { openShare } from "./store";

/** Share a bill: makes a signed link (30 days) first, then opens the menu with ready text for the customer. */
export function shareBill(bill: { id: string; number: string }) {
  openShare({
    title: `bill ${bill.number}`,
    prepare: async () => {
      const r = await api.post<{ url: string; text: string; subject: string; phone: string | null }>(`/api/v1/bills/${bill.id}/share`);
      return { url: r.url, text: r.text, subject: r.subject, phone: r.phone };
    },
  });
}
