-- AlterTable
ALTER TABLE "platform_admins" ADD COLUMN     "mfaBackupCodes" TEXT[],
ADD COLUMN     "mfaLastStep" INTEGER,
ADD COLUMN     "mfaSecret" TEXT;
