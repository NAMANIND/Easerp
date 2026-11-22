"use client";
import { useBillingSummary } from "@/features/billing/hooks";
import { useMoneySummary } from "@/features/money/hooks";
import { useDue } from "@/features/payroll/hooks";
import { useMe } from "@/shared/use-me";
import { AppBar } from "@/ui/mobile/app-bar";
import { Row, Section } from "@/ui/mobile/list";
import { Amount } from "@/ui/mobile/money";

/** Numbers for when someone does want to look on the phone. Each block follows the org's enabled modules. */
export default function SummaryPage() {
  const { hasModule } = useMe();
  const money = useMoneySummary();
  const billing = useBillingSummary();
  const due = useDue();
  return (
    <>
      <AppBar back title="Summary" />
      <main className="space-y-6 pb-8">
        {hasModule("MONEY") && money.data && (
          <Section title="Money">
            <Row chevron={false} title="Cash in hand" trailing={<Amount paise={money.data.cash} className="font-semibold" />} />
            <Row chevron={false} title="In bank" trailing={<Amount paise={money.data.bank} className="font-semibold" />} />
            <Row chevron={false} title="Funds left" trailing={<Amount paise={money.data.funds.remaining} className="font-semibold" />} />
            <Row chevron={false} title="To pay suppliers" trailing={<Amount paise={money.data.payables.outstanding} className="font-semibold" />} />
          </Section>
        )}
        {hasModule("BILLING") && billing.data && (
          <Section title="Billing">
            <Row chevron={false} title="To receive" trailing={<Amount paise={billing.data.outstanding} className="font-semibold" />} />
            <Row chevron={false} title="Overdue" trailing={<Amount paise={billing.data.overdue} className="font-semibold" />} />
            <Row chevron={false} title="Not billed yet" trailing={<Amount paise={billing.data.unbilledChallans.total} className="font-semibold" />} />
          </Section>
        )}
        {hasModule("PAYROLL") && due.data && (
          <Section title="Payroll">
            <Row chevron={false} title="Workers to pay" trailing={<Amount paise={due.data.totalToPay} className="font-semibold" />} />
            <Row chevron={false} title="Advances out" trailing={<Amount paise={due.data.advancesOut} className="font-semibold" />} />
          </Section>
        )}
      </main>
    </>
  );
}
