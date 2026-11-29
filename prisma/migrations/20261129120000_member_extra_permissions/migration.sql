-- Extra permissions given to one person on top of their role (a role stays a fixed format).
ALTER TABLE "memberships" ADD COLUMN "extraPermissions" TEXT[] DEFAULT ARRAY[]::TEXT[];
UPDATE "memberships" SET "extraPermissions" = ARRAY[]::TEXT[] WHERE "extraPermissions" IS NULL;
ALTER TABLE "memberships" ALTER COLUMN "extraPermissions" SET NOT NULL;
