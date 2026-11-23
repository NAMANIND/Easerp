"use client";
import { useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "@/shared/api-client";
import { useMe } from "@/shared/use-me";
import { Combobox } from "@/ui/mobile/combobox";
import { Amount } from "@/ui/mobile/money";
import { toast } from "@/ui/mobile/toast";
import { useSearchList } from "@/ui/mobile/use-search-list";
import { useSites, useWorkers } from "@/features/payroll/hooks";
import type { WorkerListItem } from "@/features/payroll/types";
import { useCategories, useContracts } from "../hooks";

/** Make `onCreate` for a list: POST the name, refresh the list, say so, and hand back the new option. */
function useCreator(path: string, key: string, what: string, allowed: boolean, after = "") {
  const qc = useQueryClient();
  if (!allowed) return undefined;
  return async (name: string) => {
    try {
      const r = await api.post<{ id: string; name: string }>(path, { name });
      await qc.invalidateQueries({ queryKey: [key] });
      toast(`${what} ${r.name} added${after}`);
      return { id: r.id, label: r.name };
    } catch (e) { toast(e instanceof ApiError ? e.message : `Could not add the ${what.toLowerCase()}`, { tone: "error" }); throw e; }
  };
}

/** Expense category: search the list, or add a new one while typing. */
export function CategoryPicker({ value, onChange, canCreate = true, dense, placeholder }: { value: string; onChange: (id: string) => void; dense?: boolean; placeholder?: string; /** Offer "Create" while typing (off for filters). */ canCreate?: boolean }) {
  const { can } = useMe();
  const { data, isLoading } = useCategories();
  const opts = data?.filter((c) => !c.isSystem || c.id === value).map((c) => ({ id: c.id, label: c.name }));
  const create = useCreator("/api/v1/categories", "categories", "Category", canCreate && can("settings:edit"));
  return <Combobox value={value} label={opts?.find((o) => o.id === value)?.label ?? ""} options={opts} loading={isLoading} dense={dense} placeholder={placeholder ?? (create ? "Search or add a category" : "Search categories")} clearable onChange={(id) => onChange(id)} onCreate={create} />;
}

export function SitePicker({ value, onChange, canCreate = true, dense, placeholder }: { value: string; onChange: (id: string) => void; dense?: boolean; placeholder?: string; /** Offer "Create" while typing (off for filters). */ canCreate?: boolean }) {
  const { can } = useMe();
  const { data, isLoading } = useSites();
  const opts = data?.map((s) => ({ id: s.id, label: s.name }));
  const create = useCreator("/api/v1/sites", "sites", "Site", canCreate && can("settings:edit"));
  return <Combobox value={value} label={opts?.find((o) => o.id === value)?.label ?? ""} options={opts} loading={isLoading} dense={dense} placeholder={placeholder ?? (create ? "Search or add a site" : "Search sites")} clearable onChange={(id) => onChange(id)} onCreate={create} />;
}

export function ContractPicker({ value, onChange, canCreate = true, dense, placeholder }: { value: string; onChange: (id: string) => void; dense?: boolean; placeholder?: string; /** Offer "Create" while typing (off for filters). */ canCreate?: boolean }) {
  const { can } = useMe();
  const { data, isLoading } = useContracts();
  const opts = data?.map((c) => ({ id: c.id, label: c.name }));
  const create = useCreator("/api/v1/contracts", "contracts", "Contract", canCreate && can("money:add"));
  return <Combobox value={value} label={opts?.find((o) => o.id === value)?.label ?? ""} options={opts} loading={isLoading} dense={dense} placeholder={placeholder ?? (create ? "Search or add a contract" : "Search contracts")} clearable onChange={(id) => onChange(id)} onCreate={create} />;
}

const useWorkerList = (q: string) => useWorkers({ q, filter: "all" });

/** Search your workers in a drop-down, or add a new one by name (give them a site and rate later in Payroll). */
export function WorkerPicker({ value, onPick, canCreate = true }: { value: string; onPick: (w: WorkerListItem | null) => void; canCreate?: boolean }) {
  const { can } = useMe();
  const { items: data, loading, onQuery } = useSearchList(useWorkerList);
  const label = data?.find((w) => w.id === value)?.name ?? "";
  const create = useCreator("/api/v1/workers", "workers", "Worker", canCreate && can("payroll:rates"), ". Set their site and daily rate in Payroll so attendance works.");
  // a worker made right here has no site or pay yet
  const fresh = (id: string, name: string): WorkerListItem => ({ id, name, phone: null, leftOn: null, sites: [], balance: "0", upcoming: "0", toPayNow: "0" });
  const made = useRef<WorkerListItem | null>(null);
  return (
    <Combobox
      value={value} label={label} loading={loading} placeholder={create ? "Search or add a worker" : "Search workers"} onQuery={onQuery} empty="No worker with that name."
      options={data?.map((w) => ({ id: w.id, label: w.name, keywords: w.phone ?? undefined, hint: <>owed <Amount paise={w.toPayNow} /></> }))}
      onChange={(id) => onPick(data?.find((w) => w.id === id) ?? (made.current?.id === id ? made.current : null))}
      onCreate={create ? async (name) => { const o = await create(name); made.current = fresh(o.id, o.label); return o; } : undefined}
    />
  );
}
