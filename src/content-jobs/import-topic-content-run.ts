import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Prisma } from '@prisma/client';
import { prepareImportedTopicContent } from './import-topics-content.js';

export type ImportTopicContentArgs = {
  filledDir: string;
};

export type ImportTopicContentSkip = {
  slug: string;
  reason: string;
};

export type ImportTopicContentReport = {
  updated: string[];
  skipped: ImportTopicContentSkip[];
};

type TopicRow = {
  id: string;
  slug: string;
};

export type ImportTopicContentPrisma = {
  topic: {
    findUnique: (args: { where: { id: string } }) => Promise<TopicRow | null>;
    update: (args: {
      where: { id: string };
      data: {
        content: Prisma.InputJsonValue;
        needsContentUpdate: boolean;
        contentUpdateNote: null;
      };
    }) => Promise<TopicRow>;
  };
};

type FilledRow = {
  id: string;
  slug: string;
  content: unknown;
};

/**
 * Writes filled topic content by id and clears content-update flags.
 * Invalid rows are skipped and listed.
 * @param prisma - Prisma client or test double.
 * @param args - Directory that holds filled.json and local images.
 */
export async function importTopicContent(
  prisma: ImportTopicContentPrisma,
  args: ImportTopicContentArgs,
): Promise<ImportTopicContentReport> {
  const filledDir = resolve(args.filledDir);
  const rows = await readFilledRows(filledDir);
  const report: ImportTopicContentReport = { updated: [], skipped: [] };

  for (const [index, value] of rows.entries()) {
    const parsed = parseFilledRow(value, index);
    if (!parsed.ok) {
      report.skipped.push({ slug: parsed.slug, reason: parsed.reason });
      continue;
    }
    await importFilledRow(prisma, parsed.row, filledDir, report);
  }

  return report;
}

async function importFilledRow(
  prisma: ImportTopicContentPrisma,
  row: FilledRow,
  filledDir: string,
  report: ImportTopicContentReport,
): Promise<void> {
  const topic = await prisma.topic.findUnique({ where: { id: row.id } });
  if (!topic) {
    report.skipped.push({
      slug: row.slug,
      reason: `Topic id ${row.id} not found`,
    });
    return;
  }
  if (topic.slug !== row.slug) {
    report.skipped.push({
      slug: row.slug,
      reason: `Topic id ${row.id} has slug ${topic.slug}`,
    });
    return;
  }

  try {
    const content = await prepareImportedTopicContent(
      row.content,
      topic.slug,
      filledDir,
    );
    await prisma.topic.update({
      where: { id: topic.id },
      data: {
        content: content as Prisma.InputJsonValue,
        needsContentUpdate: false,
        contentUpdateNote: null,
      },
    });
    report.updated.push(topic.slug);
  } catch (error) {
    report.skipped.push({
      slug: row.slug,
      reason: error instanceof Error ? error.message : String(error),
    });
  }
}

async function readFilledRows(filledDir: string): Promise<unknown[]> {
  const raw = JSON.parse(
    await readFile(resolve(filledDir, 'filled.json'), 'utf8'),
  ) as unknown;
  if (!Array.isArray(raw)) {
    throw new Error('filled.json must be an array of { id, slug, content }');
  }
  return raw;
}

function parseFilledRow(
  value: unknown,
  index: number,
): { ok: true; row: FilledRow } | { ok: false; slug: string; reason: string } {
  if (!isRecord(value)) {
    return { ok: false, slug: `row-${index}`, reason: 'Row must be an object' };
  }
  const slug = typeof value.slug === 'string' ? value.slug : `row-${index}`;
  if (typeof value.id !== 'string' || !value.id.trim()) {
    return { ok: false, slug, reason: 'id is required' };
  }
  if (typeof value.slug !== 'string' || !value.slug.trim()) {
    return { ok: false, slug, reason: 'slug is required' };
  }
  if (value.content === undefined) {
    return { ok: false, slug, reason: 'content is required' };
  }
  return {
    ok: true,
    row: { id: value.id, slug: value.slug, content: value.content },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Formats the filled-content import summary for stdout.
 * @param report - Updated and skipped rows.
 */
export function formatImportTopicContentReport(
  report: ImportTopicContentReport,
): string {
  const lines = [
    `Content updated: ${report.updated.length}`,
    `Skipped: ${report.skipped.length}`,
  ];
  for (const skip of report.skipped) {
    lines.push(`- ${skip.slug}: ${skip.reason}`);
  }
  return lines.join('\n');
}
