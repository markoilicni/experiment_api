import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AgentRunner } from './generate-topics-agent.js';
import {
  acquireContentJobLock,
  releaseContentJobLock,
} from './content-job-lock.js';
import { runContentJob, type ContentJobPrisma } from './content-job-run.js';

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

describe('runContentJob', () => {
  let dir: string;
  const topicFindMany = vi.fn();
  const topicFindUnique = vi.fn();
  const topicUpdate = vi.fn();
  const prisma = {
    topic: {
      findMany: topicFindMany,
      findUnique: topicFindUnique,
      update: topicUpdate,
    },
  } as unknown as ContentJobPrisma;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'content-job-run-'));
    await mkdir(join(dir, 'assets', 'topics'), { recursive: true });
    topicFindMany.mockReset();
    topicFindUnique.mockReset();
    topicUpdate.mockReset();
  });

  afterEach(async () => {
    await releaseContentJobLock(dir);
    await rm(dir, { recursive: true, force: true });
  });

  it('exports, fills, and imports one pending topic', async () => {
    topicFindMany.mockResolvedValue([
      {
        id: 't1',
        name: 'CSS structure',
        slug: 'css-structure',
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
      },
    ]);
    topicFindUnique.mockResolvedValue({ id: 't1', slug: 'css-structure' });
    topicUpdate.mockResolvedValue({ id: 't1', slug: 'css-structure' });

    const filledDir = join(dir, 'job', 'filled');
    const run = vi.fn(async (args: string[]) => {
      if (args[0] === 'status') {
        return { code: 0, stdout: 'Logged in as user@example.com', stderr: '' };
      }
      await mkdir(filledDir, { recursive: true });
      await writeFile(
        join(filledDir, 'filled.json'),
        JSON.stringify([{ id: 't1', slug: 'css-structure', content: lesson }]),
      );
      return { code: 0, stdout: '', stderr: '' };
    });
    const runner: AgentRunner = { run };

    const result = await runContentJob(
      prisma,
      { workDir: 'job', limit: 10, model: 'auto' },
      { runner, workspace: dir },
    );

    expect(result.exported).toBe(1);
    expect(result.filled).toBe(1);
    expect(result.imported.updated).toEqual(['css-structure']);
    expect(topicUpdate).toHaveBeenCalledWith({
      where: { id: 't1' },
      data: {
        content: lesson,
        needsContentUpdate: false,
        contentUpdateNote: null,
      },
    });
    expect(
      JSON.parse(
        await readFile(join(dir, 'job', 'topics-pending.json'), 'utf8'),
      ),
    ).toHaveLength(1);
  });

  it('fails when another job already holds the lock', async () => {
    await acquireContentJobLock(dir);
    await expect(
      runContentJob(
        prisma,
        { workDir: 'job', limit: 10, model: 'auto' },
        { runner: { run: vi.fn() }, workspace: dir },
      ),
    ).rejects.toThrow(/already running/);
  });
});
