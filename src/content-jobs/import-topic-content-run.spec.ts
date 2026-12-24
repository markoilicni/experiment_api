import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  importTopicContent,
  type ImportTopicContentPrisma,
} from './import-topic-content-run.js';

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

describe('importTopicContent', () => {
  let dir: string;
  let cwd: string;
  let cwdSpy: ReturnType<typeof vi.spyOn>;
  const topicFindUnique = vi.fn();
  const topicUpdate = vi.fn();
  const prisma = {
    topic: {
      findUnique: topicFindUnique,
      update: topicUpdate,
    },
  } as unknown as ImportTopicContentPrisma;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'import-content-'));
    cwd = await mkdtemp(join(tmpdir(), 'import-content-cwd-'));
    cwdSpy = vi.spyOn(process, 'cwd').mockReturnValue(cwd);
    await mkdir(join(cwd, 'assets', 'topics'), { recursive: true });
    topicFindUnique.mockReset();
    topicUpdate.mockReset();
  });

  afterEach(async () => {
    cwdSpy.mockRestore();
    await rm(dir, { recursive: true, force: true });
    await rm(cwd, { recursive: true, force: true });
  });

  it('writes content by id and clears update flags', async () => {
    await writeFile(
      join(dir, 'filled.json'),
      JSON.stringify([{ id: 't1', slug: 'css-structure', content: lesson }]),
    );
    topicFindUnique.mockResolvedValue({ id: 't1', slug: 'css-structure' });
    topicUpdate.mockResolvedValue({ id: 't1', slug: 'css-structure' });

    const report = await importTopicContent(prisma, { filledDir: dir });

    expect(topicUpdate).toHaveBeenCalledWith({
      where: { id: 't1' },
      data: {
        content: lesson,
        needsContentUpdate: false,
        contentUpdateNote: null,
      },
    });
    expect(report).toEqual({ updated: ['css-structure'], skipped: [] });
  });

  it('skips a missing topic and invalid content', async () => {
    await writeFile(
      join(dir, 'filled.json'),
      JSON.stringify([
        { id: 'missing', slug: 'gone', content: lesson },
        { id: 't2', slug: 'broken', content: { summary: 'x' } },
      ]),
    );
    topicFindUnique.mockImplementation(
      async ({ where }: { where: { id: string } }) =>
        where.id === 't2' ? { id: 't2', slug: 'broken' } : null,
    );

    const report = await importTopicContent(prisma, { filledDir: dir });

    expect(topicUpdate).not.toHaveBeenCalled();
    expect(report.updated).toEqual([]);
    expect(report.skipped.map((row) => row.reason)).toEqual([
      'Topic id missing not found',
      'markdown is required',
    ]);
  });
});
