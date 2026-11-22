"use client";
import { MapPin } from "lucide-react";
import { useSites } from "@/features/payroll/hooks";
import { AppBar } from "@/ui/mobile/app-bar";
import { EmptyState, ListSkeleton, Row, Section } from "@/ui/mobile/list";

/** Pick a site to see and manage the workers there. */
export default function SitesList() {
  const { data, isLoading } = useSites();
  return (
    <>
      <AppBar back title="Workers by site" />
      <main className="space-y-4">
        {isLoading ? <ListSkeleton rows={3} /> : !data?.length ? <EmptyState title="No sites yet" hint="Add a site in Settings first." /> : (
          <Section>{data.map((s) => <Row key={s.id} href={`/payroll/sites/${s.id}`} leading={<MapPin className="text-brand" />} title={s.name} />)}</Section>
        )}
      </main>
    </>
  );
}
