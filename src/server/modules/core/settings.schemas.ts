import { z } from "zod";

/** Org settings a client Owner (or a platform admin, for support) may edit. */
export const orgSettingsPatch = z
  .object({
    legalName: z.string().max(200).nullable(),
    gstin: z.string().length(15).nullable(),
    pan: z.string().length(10).nullable(),
    stateCode: z.string().length(2).nullable(),
    address: z.string().max(500).nullable(),
    phone: z.string().max(20).nullable(),
    email: z.string().email().nullable(),
    bankDetails: z.string().max(500).nullable(),
    upiId: z.string().max(100).regex(/^[\w.\-+]{2,256}@[a-zA-Z][a-zA-Z0-9.\-]{1,63}$/, "Enter a UPI ID like name@bank").nullable(),
    /** Attachment ids from POST /attachments (purpose logo / signature). */
    logoId: z.string().min(1).max(64).nullable(),
    signatureId: z.string().min(1).max(64).nullable(),
    weekEndDay: z.number().int().min(0).max(6),
    hoursPerDay: z.number().int().min(1).max(24),
    overtimeMultiplier: z.number().min(0).max(10),
    defaultPayMode: z.enum(["CASH", "UPI", "BANK", "CHEQUE"]),
    defaultCreditDays: z.number().int().min(0).max(365),
    defaultTemplate: z.enum(["classic", "modern", "compact"]),
    accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    defaultTaxRate: z.number().min(0).max(100).nullable(),
    billTerms: z.string().max(2000).nullable(),
    billFooter: z.string().max(500).nullable(),
    billDeclaration: z.string().max(500).nullable(),
    showUpiQr: z.boolean(),
    simpleMode: z.boolean(),
  })
  .partial()
  .strict();

export type OrgSettingsPatch = z.infer<typeof orgSettingsPatch>;

/** Numbering series a client may tune (bill and pay-slip numbers). */
export const numberingPatch = z.object({
  key: z.enum(["BILL", "PAYSLIP"]),
  prefix: z.string().max(20).optional(),
  next: z.number().int().min(1).optional(),
  padding: z.number().int().min(1).max(8).optional(),
  resetYearly: z.boolean().optional(),
});
