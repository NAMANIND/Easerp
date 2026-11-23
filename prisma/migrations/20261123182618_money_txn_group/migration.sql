-- AlterTable
ALTER TABLE "money_txns" ADD COLUMN     "groupId" TEXT;

-- CreateIndex
CREATE INDEX "money_txns_orgId_groupId_idx" ON "money_txns"("orgId", "groupId");
