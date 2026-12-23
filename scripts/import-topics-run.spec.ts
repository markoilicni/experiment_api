import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  importTopics,
  type ImportTopicsPrisma,
} from './import-topics-run.js';

const catalog = [
  {
    name: 'CSS structure',
    slug: 'css-structure',
    description: 'Rules and cascade',
    isPdp: true,
    level: 1,
  },
];

const lesson = {
  summary: 'A stylesheet is a list of rules.',
  markdown:
    '## Overview\nCSS styles a document.\n\n## Key takeaways\n- Rules have selectors.\n\n## Common misconceptions\n- CSS is not HTML.',
  resources: [
    {
      title: 'MDN: CSS',
      url: 'https://developer.mozilla.org/en-US/docs/Web/CSS',
    },
  ],
};

describe('importTopics', () => {
  let dir: string;
  const topicGroupFindUnique = vi.fn();
  const topicFindUnique = vi.fn();
  const topicFindFirst = vi.fn();
  const topicCreate = vi.fn();
  const topicUpdate = vi.fn();

  const prisma = {
    topicGroup: { findUnique: topicGroupFindUnique },
    topic: {
      findUnique: topicFindUnique,
      findFirst: topicFindFirst,
      create: topicCreate,
      update: topicUpdate,
    },
  } as unknown as ImportTopicsPrisma;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'import-run-'));
    topicGroupFindUnique.mockReset();
    topicFindUnique.mockReset();
    topicFindFirst.mockReset();
    topicCreate.mockReset();
    topicUpdate.mockReset();
    topicGroupFindUnique.mockResolvedValue({ id: 'tg-css', slug: 'css' });
    await writeFile(join(dir, 'topics.json'), JSON.stringify(catalog));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('creates a catalog topic without content', async () => {
    topicFindUnique.mockResolvedValue(null);
    topicFindFirst.mockResolvedValue(null);
    topicCreate.mockResolvedValue({
      id: 't1',
      name: 'CSS structure',
      slug: 'css-structure',
      topicGroupId: 'tg-css',
    });

    const report = await importTopics(prisma, {
      topicGroupSlug: 'css',
      catalogPath: join(dir, 'topics.json'),
    });

    expect(topicCreate).toHaveBeenCalledWith({
      data: {
        name: 'CSS structure',
        slug: 'css-structure',
        description: 'Rules and cascade',
        level: 1,
        isPdp: true,
        topicGroupId: 'tg-css',
      },
    });
    expect(report).toEqual({
      created: ['css-structure'],
      contentUpdated: [],
      skipped: [],
    });
  });

  it('skips incomplete rows and duplicate slugs in the file', async () => {
    await writeFile(
      join(dir, 'topics.json'),
      JSON.stringify([
        { name: 'Broken', level: 1 },
        catalog[0],
        catalog[0],
      ]),
    );
    topicFindUnique.mockResolvedValue(null);
    topicFindFirst.mockResolvedValue(null);
    topicCreate.mockResolvedValue({
      id: 't1',
      name: 'CSS structure',
      slug: 'css-structure',
      topicGroupId: 'tg-css',
    });

    const report = await importTopics(prisma, {
      topicGroupSlug: 'css',
      catalogPath: join(dir, 'topics.json'),
    });

    expect(report.created).toEqual(['css-structure']);
    expect(report.skipped.map((row) => row.reason)).toEqual([
      'slug is required',
      'Duplicate slug or name in the catalog file',
    ]);
  });

  it('reuses an existing group topic and writes content from the data dir', async () => {
    const dataDir = join(dir, 'content');
    await mkdir(dataDir);
    await writeFile(join(dataDir, 'css-structure.json'), JSON.stringify(lesson));
    topicFindUnique.mockResolvedValue({
      id: 't1',
      name: 'CSS structure',
      slug: 'css-structure',
      topicGroupId: 'tg-css',
    });
    topicUpdate.mockResolvedValue({
      id: 't1',
      name: 'CSS structure',
      slug: 'css-structure',
      topicGroupId: 'tg-css',
    });

    const report = await importTopics(prisma, {
      topicGroupSlug: 'css',
      catalogPath: join(dir, 'topics.json'),
      topicDataDir: dataDir,
    });

    expect(topicCreate).not.toHaveBeenCalled();
    expect(topicUpdate).toHaveBeenCalledWith({
      where: { id: 't1' },
      data: { content: lesson },
    });
    expect(report.contentUpdated).toEqual(['css-structure']);
    expect(report.created).toEqual([]);
  });

  it('fails when the topic group slug is missing', async () => {
    topicGroupFindUnique.mockResolvedValue(null);
    await expect(
      importTopics(prisma, {
        topicGroupSlug: 'missing',
        catalogPath: join(dir, 'topics.json'),
      }),
    ).rejects.toThrow(/not found/);
  });
});
