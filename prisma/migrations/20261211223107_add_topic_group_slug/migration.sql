-- AlterTable: temporary default so existing rows accept NOT NULL
ALTER TABLE "TopicGroup" ADD COLUMN "slug" TEXT NOT NULL DEFAULT 'pending';

-- Backfill a unique slug per row (stable; admins can edit to kebab names later)
UPDATE "TopicGroup" SET "slug" = 'topic-group-' || "id" WHERE "slug" = 'pending';

-- CreateIndex
CREATE UNIQUE INDEX "TopicGroup_slug_key" ON "TopicGroup"("slug");
