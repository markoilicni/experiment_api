-- Shared topic catalog: drop owned-by-discipline tree; add curriculum join, topic level, exclusions.
-- Test data only: wipe curriculum rows rather than migrate content.

PRAGMA foreign_keys=OFF;

-- Clear dependent rows (test data only; intentional full wipe)
DELETE FROM "UserTopic" WHERE "id" IS NOT NULL;
DELETE FROM "Comment" WHERE "entityType" = 'TOPIC';
DELETE FROM "Topic" WHERE "id" IS NOT NULL;
DELETE FROM "TopicGroup" WHERE "id" IS NOT NULL;

-- Recreate TopicGroup without disciplineId / isPdp; global unique name
CREATE TABLE "new_TopicGroup" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_TopicGroup" ("id", "name", "description", "createdAt", "updatedAt")
SELECT "id", "name", "description", "createdAt", "updatedAt" FROM "TopicGroup";
DROP TABLE "TopicGroup";
ALTER TABLE "new_TopicGroup" RENAME TO "TopicGroup";
CREATE UNIQUE INDEX "TopicGroup_name_key" ON "TopicGroup"("name");

-- Recreate Topic with required level
CREATE TABLE "new_Topic" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "level" INTEGER NOT NULL,
    "isPdp" BOOLEAN NOT NULL DEFAULT false,
    "content" JSONB,
    "needsContentUpdate" BOOLEAN NOT NULL DEFAULT false,
    "contentUpdateNote" TEXT,
    "topicGroupId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Topic_topicGroupId_fkey" FOREIGN KEY ("topicGroupId") REFERENCES "TopicGroup" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
DROP TABLE IF EXISTS "Topic";
ALTER TABLE "new_Topic" RENAME TO "Topic";
CREATE UNIQUE INDEX "Topic_topicGroupId_name_key" ON "Topic"("topicGroupId", "name");

CREATE TABLE "DisciplineTopicGroup" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "disciplineId" TEXT NOT NULL,
    "topicGroupId" TEXT NOT NULL,
    "maxLevel" INTEGER,
    "isPdp" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DisciplineTopicGroup_disciplineId_fkey" FOREIGN KEY ("disciplineId") REFERENCES "Discipline" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DisciplineTopicGroup_topicGroupId_fkey" FOREIGN KEY ("topicGroupId") REFERENCES "TopicGroup" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "DisciplineTopicGroup_disciplineId_topicGroupId_key" ON "DisciplineTopicGroup"("disciplineId", "topicGroupId");

CREATE TABLE "TopicDisciplineExclusion" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "disciplineId" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "TopicDisciplineExclusion_disciplineId_fkey" FOREIGN KEY ("disciplineId") REFERENCES "Discipline" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TopicDisciplineExclusion_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "Topic" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "TopicDisciplineExclusion_disciplineId_topicId_key" ON "TopicDisciplineExclusion"("disciplineId", "topicId");

PRAGMA foreign_key_check;
PRAGMA foreign_keys=ON;
