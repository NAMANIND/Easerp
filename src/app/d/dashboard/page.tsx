import { redirect } from "next/navigation";

/** The desktop home already is the dashboard. */
export default function DashboardRedirect() { redirect("/"); }
