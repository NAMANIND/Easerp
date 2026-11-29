-- A person either follows their role (a template) or has their own custom set of permissions.
ALTER TABLE "memberships" RENAME COLUMN "extraPermissions" TO "customPermissions";
ALTER TABLE "memberships" ADD COLUMN "customAccess" BOOLEAN NOT NULL DEFAULT false;
