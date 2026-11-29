"use client";
import { FullDashboard } from "@/features/dashboard/mobile-dashboard";
import { AppBar } from "@/ui/mobile/app-bar";

/** Every number and chart for the firm, laid out for a phone. Only for roles that may see reports. */
export default function DashboardPage() {
  return (
    <>
      <AppBar back title="Dashboard" />
      <main className="pt-1"><FullDashboard /></main>
    </>
  );
}
