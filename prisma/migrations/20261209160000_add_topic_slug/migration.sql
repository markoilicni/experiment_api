-- AlterTable: temporary default so existing rows accept NOT NULL
ALTER TABLE "Topic" ADD COLUMN "slug" TEXT NOT NULL DEFAULT 'pending';

-- Backfill a unique slug per row (stable; admins can edit to kebab names later)
UPDATE "Topic" SET "slug" = 'topic-' || "id" WHERE "slug" = 'pending';

-- CreateIndex
CREATE UNIQUE INDEX "Topic_slug_key" ON "Topic"("slug");
