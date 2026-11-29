-- Print a pay-by-UPI QR on bill PDFs (only when a UPI ID is set).
ALTER TABLE "org_settings" ADD COLUMN "showUpiQr" BOOLEAN NOT NULL DEFAULT true;
