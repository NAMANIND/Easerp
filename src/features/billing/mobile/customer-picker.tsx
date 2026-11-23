"use client";
import { useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "@/shared/api-client";
import { useMe } from "@/shared/use-me";
import { Combobox } from "@/ui/mobile/combobox";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { useSearchList } from "@/ui/mobile/use-search-list";
import { useCustomers } from "../hooks";

const useCustomerList = (q: string) => useCustomers({ q, filter: "" });

/** Search your customers in a drop-down, or add a new one right there. */
export function CustomerPicker({ value, name, onChange, dense, autoFocus }: { value: string; name: string; onChange: (id: string, name: string) => void; dense?: boolean; autoFocus?: boolean }) {
  const qc = useQueryClient();
  const { can } = useMe();
  const { items: data, loading, onQuery } = useSearchList(useCustomerList);
  return (
    <Combobox
      value={value} label={name} dense={dense} autoFocus={autoFocus} placeholder={can("billing:challan") ? "Search or add customer" : "Search customers"} loading={loading} onQuery={onQuery}
      options={data?.map((c) => ({ id: c.id, label: c.name, keywords: c.phone ?? undefined, hint: BigInt(c.balance) > 0n ? <>due <Amount paise={c.balance} /></> : undefined }))}
      onChange={onChange}
      onCreate={can("billing:challan") ? async (n) => {
        try {
          const c = await api.post<{ id: string; name: string }>("/api/v1/customers", { name: n });
          await qc.invalidateQueries({ queryKey: ["customers"] });
          toast(`Customer ${c.name} added`);
          return { id: c.id, label: c.name };
        } catch (e) { toast(e instanceof ApiError ? e.message : "Could not add the customer", { tone: "error" }); throw e; }
      } : undefined}
    />
  );
}
