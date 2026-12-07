-- AlterTable
ALTER TABLE "Topic" ADD COLUMN "needsContentUpdate" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Topic" ADD COLUMN "contentUpdateNote" TEXT;
