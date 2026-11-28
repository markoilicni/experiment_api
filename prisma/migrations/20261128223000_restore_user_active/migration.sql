-- Restore active column dropped when User was redefined for pdpId
ALTER TABLE "User" ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true;
