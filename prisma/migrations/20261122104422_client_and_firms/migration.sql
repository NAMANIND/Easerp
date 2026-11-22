-- Clients own up to 3 firms (organizations). Every existing organization becomes the PRIMARY firm of its own new client.

-- CreateTable
CREATE TABLE "clients" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "maxFirms" INTEGER NOT NULL DEFAULT 3,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clients_pkey" PRIMARY KEY ("id")
);

-- AlterTable (nullable first so existing rows can be filled in)
ALTER TABLE "organizations" ADD COLUMN "clientId" TEXT,
ADD COLUMN "isPrimary" BOOLEAN NOT NULL DEFAULT false;

-- Backfill: one client per existing organization, named after it; that organization is the primary firm.
INSERT INTO "clients" ("id", "name", "maxFirms", "createdAt")
SELECT 'client_' || "id", "name", 3, "createdAt" FROM "organizations";

UPDATE "organizations" SET "clientId" = 'client_' || "id", "isPrimary" = true;

ALTER TABLE "organizations" ALTER COLUMN "clientId" SET NOT NULL;

-- CreateIndex
CREATE INDEX "organizations_clientId_idx" ON "organizations"("clientId");

-- AddForeignKey
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
