import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  acquireContentJobLock,
  releaseContentJobLock,
} from './content-job-lock.js';
import {
  readContentJobStatus,
  writeContentJobStatus,
} from './content-job-status.js';

describe('content job status', () => {
  let dir: string;
  let cwdSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'content-job-status-'));
    cwdSpy = vi.spyOn(process, 'cwd').mockReturnValue(dir);
  });

  afterEach(async () => {
    await releaseContentJobLock(dir);
    cwdSpy.mockRestore();
    await rm(dir, { recursive: true, force: true });
  });

  it('returns idle when no job has run', async () => {
    await expect(readContentJobStatus(dir)).resolves.toEqual({
      state: 'idle',
      remaining: 0,
      total: 0,
      currentSlug: null,
      error: null,
    });
  });

  it('reads progress while the lock is held', async () => {
    await acquireContentJobLock(dir);
    await mkdir(join(dir, 'work', 'content-job', 'filled'), {
      recursive: true,
    });
    await writeFile(
      join(dir, 'work', 'content-job', 'filled', 'progress.json'),
      JSON.stringify({
        remaining: 4,
        total: 10,
        currentSlug: 'flexbox',
      }),
    );

    await expect(readContentJobStatus(dir)).resolves.toEqual({
      state: 'running',
      remaining: 4,
      total: 10,
      currentSlug: 'flexbox',
      error: null,
    });
  });

  it('returns the last stored status when idle', async () => {
    await writeContentJobStatus(
      {
        state: 'failed',
        remaining: 0,
        total: 10,
        currentSlug: null,
        error: 'Agent fill failed',
      },
      dir,
    );
    await expect(readContentJobStatus(dir)).resolves.toMatchObject({
      state: 'failed',
      error: 'Agent fill failed',
    });
  });
});
