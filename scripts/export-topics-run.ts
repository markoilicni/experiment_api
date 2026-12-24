import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Prisma } from '@prisma/client';
import type { ExportTopicsArgs } from './export-topics-args.js';

export type ExportTopicRow = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  level: number;
  isPdp: boolean;
  content: Prisma.JsonValue | null;
  needsContentUpdate: boolean;
  contentUpdateNote: string | null;
  topicGroupId: string;
  createdAt: Date;
  updatedAt: Date;
  topicGroup: { slug: string };
};

export type ExportedTopic = {
  topicGroupSlug: string;
  id: string;
  name: string;
  slug: string;
  description: string | null;
  level: number;
  isPdp: boolean;
  needsContentUpdate: boolean;
  contentUpdateNote: string | null;
  topicGroupId: string;
  createdAt: Date;
  updatedAt: Date;
  content?: Prisma.JsonValue;
};

export type ExportTopicsPrisma = {
  topic: {
    findMany: (args: {
      include: { topicGroup: { select: { slug: true } } };
    }) => Promise<ExportTopicRow[]>;
  };
};

/**
 * True when a topic has no content, or a described content-update request.
 * @param topic - Topic row loaded with its group slug.
 */
export function topicNeedsContentWork(topic: {
  content: Prisma.JsonValue | null;
  needsContentUpdate: boolean;
  contentUpdateNote: string | null;
}): boolean {
  if (topic.content === null) {
    return true;
  }
  return (
    topic.needsContentUpdate &&
    (topic.contentUpdateNote?.trim().length ?? 0) > 0
  );
}

/**
 * Maps a pending topic row to the export JSON shape.
 * Empty content is omitted; stored content is copied as-is.
 * @param topic - Topic row loaded with its group slug.
 */
export function toExportedTopic(topic: ExportTopicRow): ExportedTopic {
  const exported: ExportedTopic = {
    topicGroupSlug: topic.topicGroup.slug,
    id: topic.id,
    name: topic.name,
    slug: topic.slug,
    description: topic.description,
    level: topic.level,
    isPdp: topic.isPdp,
    needsContentUpdate: topic.needsContentUpdate,
    contentUpdateNote: topic.contentUpdateNote,
    topicGroupId: topic.topicGroupId,
    createdAt: topic.createdAt,
    updatedAt: topic.updatedAt,
  };
  if (topic.content !== null) {
    exported.content = topic.content;
  }
  return exported;
}

function compareExportedTopics(
  left: ExportTopicRow,
  right: ExportTopicRow,
): number {
  const group = left.topicGroup.slug.localeCompare(right.topicGroup.slug);
  if (group !== 0) {
    return group;
  }
  if (left.level !== right.level) {
    return left.level - right.level;
  }
  return left.name.localeCompare(right.name);
}

/**
 * Writes pending topics from every group to a pretty-printed JSON file.
 * @param prisma - Prisma client or test double.
 * @param args - Parsed CLI output path.
 */
export async function exportTopics(
  prisma: ExportTopicsPrisma,
  args: ExportTopicsArgs,
): Promise<ExportedTopic[]> {
  const topics = await prisma.topic.findMany({
    include: { topicGroup: { select: { slug: true } } },
  });
  const exported = topics
    .filter(topicNeedsContentWork)
    .sort(compareExportedTopics)
    .map(toExportedTopic);

  await writeFile(
    resolve(args.outputPath),
    `${JSON.stringify(exported, null, 2)}\n`,
    'utf8',
  );
  return exported;
}
