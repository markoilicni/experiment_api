import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AgentRunner } from './generate-topics-agent.js';
import { generateTopics } from './generate-topics-run.js';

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

const pending = [
  { id: 't1', slug: 'css-structure', name: 'CSS structure' },
  { id: 't2', slug: 'flexbox', name: 'Flexbox' },
];

describe('generateTopics', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'generate-run-'));
    await writeFile(join(dir, 'pending.json'), JSON.stringify(pending));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('writes an empty filled file and skips the agent when nothing is pending', async () => {
    await writeFile(join(dir, 'pending.json'), '[]');
    const run = vi.fn();
    const filled = await generateTopics(
      {
        pendingPath: join(dir, 'pending.json'),
        outDir: join(dir, 'out'),
        limit: 10,
        model: 'auto',
      },
      { runner: { run }, workspace: dir },
    );
    expect(filled).toEqual([]);
    expect(run).not.toHaveBeenCalled();
    expect(
      JSON.parse(await readFile(join(dir, 'out', 'filled.json'), 'utf8')),
    ).toEqual([]);
  });

  it('runs the agent for the limited batch and accepts filled.json', async () => {
    const outDir = join(dir, 'out');
    const run = vi.fn(async (args: string[]) => {
      if (args[0] === 'status') {
        return { code: 0, stdout: 'Logged in as user@example.com', stderr: '' };
      }
      await writeFile(
        join(outDir, 'filled.json'),
        JSON.stringify([{ id: 't1', slug: 'css-structure', content: lesson }]),
      );
      return { code: 0, stdout: '', stderr: '' };
    });
    const runner: AgentRunner = { run };

    const filled = await generateTopics(
      {
        pendingPath: join(dir, 'pending.json'),
        outDir,
        limit: 1,
        model: 'auto',
      },
      { runner, workspace: dir },
    );

    expect(filled).toHaveLength(1);
    expect(
      JSON.parse(await readFile(join(outDir, 'batch.json'), 'utf8')),
    ).toEqual([pending[0]]);
    expect(run).toHaveBeenCalledTimes(2);
    expect(
      JSON.parse(await readFile(join(outDir, 'progress.json'), 'utf8')),
    ).toEqual({
      remaining: 0,
      total: 1,
      currentSlug: null,
    });
  });

  it('fails when the agent does not write valid filled.json', async () => {
    const run = vi.fn(async (args: string[]) => {
      if (args[0] === 'status') {
        return { code: 0, stdout: 'Logged in as user@example.com', stderr: '' };
      }
      return { code: 0, stdout: '', stderr: '' };
    });

    await expect(
      generateTopics(
        {
          pendingPath: join(dir, 'pending.json'),
          outDir: join(dir, 'out'),
          limit: 10,
          model: 'auto',
        },
        { runner: { run }, workspace: dir },
      ),
    ).rejects.toThrow(/filled\.json/);
  });
});
