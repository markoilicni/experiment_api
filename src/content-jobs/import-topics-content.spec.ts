import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { prepareImportedTopicContent } from './import-topics-content.js';

const SVG = '<svg xmlns="http://www.w3.org/2000/svg"></svg>';

const lesson = {
  summary: 'Boxes have content, padding, border, and margin.',
  markdown:
    '## Overview\nSee the diagram.\n\n![Box model](css-box-model.svg)\n\n## Key takeaways\n- Boxes nest.\n\n## Common misconceptions\n- Margin is not padding.',
  resources: [
    {
      title: 'MDN: CSS box model',
      url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Box_model',
    },
  ],
};

describe('prepareImportedTopicContent', () => {
  let cwd: string;
  let dataDir: string;
  let cwdSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    cwd = await mkdtemp(join(tmpdir(), 'import-cwd-'));
    dataDir = await mkdtemp(join(tmpdir(), 'import-data-'));
    cwdSpy = vi.spyOn(process, 'cwd').mockReturnValue(cwd);
    await mkdir(join(cwd, 'assets', 'topics'), { recursive: true });
  });

  afterEach(async () => {
    cwdSpy.mockRestore();
    await rm(cwd, { recursive: true, force: true });
    await rm(dataDir, { recursive: true, force: true });
  });

  it('copies a local image and stores the rewritten file name', async () => {
    await writeFile(join(dataDir, 'css-box-model.svg'), SVG);

    const content = await prepareImportedTopicContent(
      lesson,
      'css-box-model',
      dataDir,
    );

    expect(content.markdown).toContain('![Box model](css-box-model-1.svg)');
    expect(content.images).toEqual([
      { name: 'css-box-model-1.svg', alt: 'Box model' },
    ]);
    expect(
      await readFile(
        join(cwd, 'assets', 'topics', 'css-box-model-1.svg'),
        'utf8',
      ),
    ).toBe(SVG);
  });

  it('rejects content whose local image file is missing', async () => {
    await expect(
      prepareImportedTopicContent(lesson, 'css-box-model', dataDir),
    ).rejects.toThrow(/missing/);
  });
});
