import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { normalizeTopicSlug } from '../src/topics/topic-slug.js';
import { prepareImportedTopicContent } from '../src/content-jobs/import-topics-content.js';
import type { ImportTopicsArgs } from './import-topics-args.js';

export type CatalogTopicInput = {
  name: string;
  slug: string;
  description?: string;
  isPdp: boolean;
  level: number;
};

export type ImportSkip = {
  slug: string;
  reason: string;
};

export type ImportTopicsReport = {
  created: string[];
  contentUpdated: string[];
  skipped: ImportSkip[];
};

type TopicRow = {
  id: string;
  name: string;
  slug: string;
  topicGroupId: string;
};

export type ImportTopicsPrisma = {
  topicGroup: {
    findUnique: (args: {
      where: { slug: string };
    }) => Promise<{ id: string; slug: string } | null>;
  };
  topic: {
    findUnique: (args: { where: { slug: string } }) => Promise<TopicRow | null>;
    findFirst: (args: {
      where: { topicGroupId: string; name: string };
    }) => Promise<TopicRow | null>;
    create: (args: {
      data: {
        name: string;
        slug: string;
        description?: string;
        level: number;
        isPdp: boolean;
        topicGroupId: string;
      };
    }) => Promise<TopicRow>;
    update: (args: {
      where: { id: string };
      data: { content: unknown };
    }) => Promise<TopicRow>;
  };
};

/**
 * Imports catalog topics into one group and optionally writes lesson JSON.
 * Incomplete or duplicate rows are skipped; the report lists every skip.
 * @param prisma - Prisma client or test double.
 * @param args - Parsed CLI flags.
 */
export async function importTopics(
  prisma: ImportTopicsPrisma,
  args: ImportTopicsArgs,
): Promise<ImportTopicsReport> {
  const group = await prisma.topicGroup.findUnique({
    where: { slug: args.topicGroupSlug },
  });
  if (!group) {
    throw new Error(`Topic group slug ${args.topicGroupSlug} not found`);
  }

  const catalog = await readCatalog(args.catalogPath);
  const report: ImportTopicsReport = {
    created: [],
    contentUpdated: [],
    skipped: [],
  };
  const seenSlugs = new Set<string>();
  const seenNames = new Set<string>();

  for (const [index, row] of catalog.entries()) {
    const parsed = parseCatalogTopic(row, index);
    if (!parsed.ok) {
      report.skipped.push({ slug: parsed.slug, reason: parsed.reason });
      continue;
    }
    const topic = parsed.topic;
    if (seenSlugs.has(topic.slug) || seenNames.has(topic.name)) {
      report.skipped.push({
        slug: topic.slug,
        reason: 'Duplicate slug or name in the catalog file',
      });
      continue;
    }
    seenSlugs.add(topic.slug);
    seenNames.add(topic.name);

    try {
      const stored = await upsertCatalogTopic(prisma, group.id, topic, report);
      if (!stored || !args.topicDataDir) {
        continue;
      }
      await importTopicContent(prisma, stored, args.topicDataDir, report);
    } catch (error) {
      report.skipped.push({
        slug: topic.slug,
        reason: errorMessage(error),
      });
    }
  }

  return report;
}

async function upsertCatalogTopic(
  prisma: ImportTopicsPrisma,
  topicGroupId: string,
  topic: CatalogTopicInput,
  report: ImportTopicsReport,
): Promise<TopicRow | null> {
  const existingSlug = await prisma.topic.findUnique({
    where: { slug: topic.slug },
  });
  if (existingSlug && existingSlug.topicGroupId !== topicGroupId) {
    report.skipped.push({
      slug: topic.slug,
      reason: 'Topic slug already exists in another topic group',
    });
    return null;
  }
  if (existingSlug) {
    return existingSlug;
  }

  const existingName = await prisma.topic.findFirst({
    where: { topicGroupId, name: topic.name },
  });
  if (existingName) {
    report.skipped.push({
      slug: topic.slug,
      reason: 'Topic name already exists in this topic group',
    });
    return null;
  }

  const created = await prisma.topic.create({
    data: {
      name: topic.name,
      slug: topic.slug,
      description: topic.description,
      level: topic.level,
      isPdp: topic.isPdp,
      topicGroupId,
    },
  });
  report.created.push(topic.slug);
  return created;
}

async function importTopicContent(
  prisma: ImportTopicsPrisma,
  topic: TopicRow,
  dataDir: string,
  report: ImportTopicsReport,
): Promise<void> {
  const filePath = resolve(dataDir, `${topic.slug}.json`);
  let rawText: string;
  try {
    rawText = await readFile(filePath, 'utf8');
  } catch {
    return;
  }

  const content = await prepareImportedTopicContent(
    JSON.parse(rawText) as unknown,
    topic.slug,
    dataDir,
  );
  await prisma.topic.update({
    where: { id: topic.id },
    data: { content },
  });
  report.contentUpdated.push(topic.slug);
}

async function readCatalog(catalogPath: string): Promise<unknown[]> {
  const raw = JSON.parse(
    await readFile(resolve(catalogPath), 'utf8'),
  ) as unknown;
  if (!Array.isArray(raw)) {
    throw new Error('Catalog JSON must be an array of topics');
  }
  return raw;
}

function parseCatalogTopic(
  value: unknown,
  index: number,
):
  | { ok: true; topic: CatalogTopicInput }
  | { ok: false; slug: string; reason: string } {
  const fallbackSlug = `row-${index + 1}`;
  if (!isRecord(value)) {
    return {
      ok: false,
      slug: fallbackSlug,
      reason: 'Topic row must be an object',
    };
  }
  const slugValue = typeof value.slug === 'string' ? value.slug : fallbackSlug;
  if (typeof value.name !== 'string' || value.name.trim().length === 0) {
    return { ok: false, slug: slugValue, reason: 'name is required' };
  }
  if (typeof value.slug !== 'string' || value.slug.trim().length === 0) {
    return { ok: false, slug: fallbackSlug, reason: 'slug is required' };
  }
  if (
    typeof value.level !== 'number' ||
    !Number.isInteger(value.level) ||
    value.level < 1 ||
    value.level > 7
  ) {
    return {
      ok: false,
      slug: value.slug,
      reason: 'level must be an integer from 1 to 7',
    };
  }
  if (
    value.description !== undefined &&
    typeof value.description !== 'string'
  ) {
    return {
      ok: false,
      slug: value.slug,
      reason: 'description must be a string',
    };
  }
  if (value.isPdp !== undefined && typeof value.isPdp !== 'boolean') {
    return { ok: false, slug: value.slug, reason: 'isPdp must be a boolean' };
  }

  try {
    return {
      ok: true,
      topic: {
        name: value.name.trim(),
        slug: normalizeTopicSlug(value.slug),
        description:
          typeof value.description === 'string' ? value.description : undefined,
        isPdp: value.isPdp ?? false,
        level: value.level,
      },
    };
  } catch {
    return {
      ok: false,
      slug: value.slug,
      reason: 'Slug must be lowercase kebab-case (letters, digits, hyphens)',
    };
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Formats the import summary for stdout.
 * @param report - Created, updated, and skipped rows.
 */
export function formatImportTopicsReport(report: ImportTopicsReport): string {
  const lines = [
    `Created: ${report.created.length}`,
    `Content updated: ${report.contentUpdated.length}`,
    `Skipped: ${report.skipped.length}`,
  ];
  for (const skip of report.skipped) {
    lines.push(`- ${skip.slug}: ${skip.reason}`);
  }
  return lines.join('\n');
}
