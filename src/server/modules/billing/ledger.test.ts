import { describe, expect, it } from "vitest";
import { buildStatement, type Book } from "./ledger";

const d = (s: string) => new Date(s + "T00:00:00Z");
const book = (over: Partial<Book> = {}): Book => ({
  customer: { id: "c", name: "Gupta", openingBalance: 0n, creditDays: 15, createdAt: d("2026-01-01") },
  bills: [], challans: [], payments: [], allocations: [], ...over,
});

describe("buildStatement", () => {
  it("balance = bills + unbilled challans + opening − payments, with a running ledger", () => {
    const s = buildStatement(
      book({
        customer: { id: "c", name: "G", openingBalance: 1000n, creditDays: 15, createdAt: d("2026-01-01") },
        bills: [{ id: "b1", number: "INV-1", date: d("2026-02-01"), dueDate: d("2026-02-16"), total: 5000n, createdAt: d("2026-02-01") }],
        challans: [{ id: "c1", bookNo: "1", billNo: "10", date: d("2026-02-10"), total: 700n, status: "OPEN", createdAt: d("2026-02-10") }],
        payments: [{ id: "p1", date: d("2026-02-20"), amount: 2000n, mode: "CASH", reference: null, createdAt: d("2026-02-20") }],
      }),
      15, d("2026-03-01"),
    );
    expect(s.balance).toBe(4700n);
    expect(s.entries.map((e) => e.balance)).toEqual([1000n, 6000n, 6700n, 4700n]);
    expect(s.unbilledTotal).toBe(700n);
    expect(s.unbilledCount).toBe(1);
  });

  it("applies unallocated credit oldest-first and buckets what is left by days overdue", () => {
    const s = buildStatement(
      book({
        bills: [
          { id: "b1", number: "1", date: d("2026-01-01"), dueDate: d("2026-01-16"), total: 1000n, createdAt: d("2026-01-01") },
          { id: "b2", number: "2", date: d("2026-02-10"), dueDate: d("2026-02-25"), total: 2000n, createdAt: d("2026-02-10") },
        ],
        payments: [{ id: "p", date: d("2026-02-11"), amount: 1500n, mode: "UPI", reference: null, createdAt: d("2026-02-11") }],
      }),
      15, d("2026-03-05"),
    );
    // credit 1500: b1 cleared, b2 left 1500 (due 2026-02-25, 8 days overdue)
    expect(s.docs.find((x) => x.id === "b1")?.status).toBe("paid");
    expect(s.docs.find((x) => x.id === "b2")).toMatchObject({ outstanding: 1500n, status: "partial", daysOverdue: 8 });
    expect(s.aging.d1to15).toBe(1500n);
    expect(s.overdueTotal).toBe(1500n);
    expect(s.balance).toBe(1500n);
  });

  it("puts the opening balance first even when the customer record is newer than the documents", () => {
    const s = buildStatement(
      book({
        customer: { id: "c", name: "G", openingBalance: 1000n, creditDays: 15, createdAt: d("2026-11-22") },
        challans: [{ id: "c1", bookNo: "1", billNo: "1", date: d("2026-11-10"), total: 500n, status: "OPEN", createdAt: d("2026-11-22") }],
      }),
      15, d("2026-11-22"),
    );
    expect(s.entries.map((e) => e.kind)).toEqual(["opening", "challan"]);
    expect(s.entries[1]!.balance).toBe(1500n);
  });

  it("reports leftover credit when payments exceed dues", () => {
    const s = buildStatement(book({ payments: [{ id: "p", date: d("2026-02-11"), amount: 900n, mode: "CASH", reference: null, createdAt: d("2026-02-11") }] }), 15, d("2026-03-01"));
    expect(s.credit).toBe(900n);
    expect(s.balance).toBe(-900n);
  });
});
