import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  exportTopics,
  type ExportTopicRow,
  type ExportTopicsPrisma,
} from './export-topics-run.js';

const storedContent = {
  summary: 'A stylesheet is a list of rules.',
  markdown:
    '## Overview\nCSS styles a document.\n\n## Key takeaways\n- Rules have selectors.\n\n## Common misconceptions\n- CSS is not HTML.',
  resources: [
    {
      title: 'MDN: CSS',
      url: 'https://developer.mozilla.org/en-US/docs/Web/CSS',
    },
  ],
  images: [{ name: 'css-structure-1.svg', alt: 'Cascade' }],
};

function topic(
  overrides: Partial<ExportTopicRow> &
    Pick<ExportTopicRow, 'id' | 'name' | 'slug'>,
): ExportTopicRow {
  return {
    description: null,
    level: 1,
    isPdp: false,
    content: null,
    needsContentUpdate: false,
    contentUpdateNote: null,
    topicGroupId: 'tg-css',
    createdAt: new Date('2026-12-01T10:00:00.000Z'),
    updatedAt: new Date('2026-12-20T10:00:00.000Z'),
    topicGroup: { slug: 'css' },
    ...overrides,
  };
}

describe('exportTopics', () => {
  let dir: string;
  const topicFindMany = vi.fn();
  const prisma = {
    topic: { findMany: topicFindMany },
  } as unknown as ExportTopicsPrisma;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'export-run-'));
    topicFindMany.mockReset();
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('exports empty content without a content key', async () => {
    topicFindMany.mockResolvedValue([
      topic({ id: 't-empty', name: 'Flexbox', slug: 'flexbox', level: 2 }),
    ]);
    const outputPath = join(dir, 'topics-pending.json');

    const exported = await exportTopics(prisma, { outputPath });
    const written = JSON.parse(await readFile(outputPath, 'utf8')) as unknown[];

    expect(exported).toHaveLength(1);
    expect(exported[0]).toMatchObject({
      topicGroupSlug: 'css',
      id: 't-empty',
      name: 'Flexbox',
      slug: 'flexbox',
      description: null,
      level: 2,
      isPdp: false,
      needsContentUpdate: false,
      contentUpdateNote: null,
      topicGroupId: 'tg-css',
    });
    expect(exported[0]).not.toHaveProperty('content');
    expect(written[0]).not.toHaveProperty('content');
  });

  it('exports stored content when a described change request is set', async () => {
    topicFindMany.mockResolvedValue([
      topic({
        id: 't-update',
        name: 'Grid',
        slug: 'grid',
        content: storedContent,
        needsContentUpdate: true,
        contentUpdateNote: 'Refresh examples',
      }),
    ]);
    const outputPath = join(dir, 'topics-pending.json');

    const exported = await exportTopics(prisma, { outputPath });

    expect(exported[0]?.content).toEqual(storedContent);
    expect(exported[0]?.contentUpdateNote).toBe('Refresh examples');
  });

  it('skips complete topics and undescribed change requests', async () => {
    topicFindMany.mockResolvedValue([
      topic({
        id: 't-done',
        name: 'Cascade',
        slug: 'cascade',
        content: storedContent,
      }),
      topic({
        id: 't-flag',
        name: 'Colors',
        slug: 'colors',
        content: storedContent,
        needsContentUpdate: true,
        contentUpdateNote: '   ',
      }),
    ]);
    const outputPath = join(dir, 'topics-pending.json');

    const exported = await exportTopics(prisma, { outputPath });
    const written = JSON.parse(await readFile(outputPath, 'utf8')) as unknown[];

    expect(exported).toEqual([]);
    expect(written).toEqual([]);
  });

  it('sorts by group slug, then level, then name', async () => {
    topicFindMany.mockResolvedValue([
      topic({
        id: 't-html',
        name: 'Forms',
        slug: 'forms',
        topicGroupId: 'tg-html',
        topicGroup: { slug: 'html' },
      }),
      topic({
        id: 't-css-b',
        name: 'Grid',
        slug: 'grid',
        level: 2,
      }),
      topic({
        id: 't-css-a',
        name: 'Flexbox',
        slug: 'flexbox',
        level: 2,
      }),
      topic({
        id: 't-css-1',
        name: 'Cascade',
        slug: 'cascade',
        level: 1,
      }),
    ]);

    const exported = await exportTopics(prisma, {
      outputPath: join(dir, 'topics-pending.json'),
    });

    expect(exported.map((row) => row.slug)).toEqual([
      'cascade',
      'flexbox',
      'grid',
      'forms',
    ]);
  });
});
