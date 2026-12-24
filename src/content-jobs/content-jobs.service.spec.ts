import { HttpException } from '@nestjs/common';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  acquireContentJobLock,
  releaseContentJobLock,
} from './content-job-lock.js';
import { ContentJobsService } from './content-jobs.service.js';
import { runContentJob } from './content-job-run.js';

vi.mock('./content-job-run.js', () => ({
  runContentJob: vi.fn(),
}));

describe('ContentJobsService', () => {
  let dir: string;
  let cwdSpy: ReturnType<typeof vi.spyOn>;
  const service = new ContentJobsService({} as PrismaService);

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'content-jobs-service-'));
    cwdSpy = vi.spyOn(process, 'cwd').mockReturnValue(dir);
    vi.mocked(runContentJob).mockReset();
  });

  afterEach(async () => {
    await releaseContentJobLock(dir);
    cwdSpy.mockRestore();
    await rm(dir, { recursive: true, force: true });
  });

  it('starts a job and returns running status', async () => {
    vi.mocked(runContentJob).mockResolvedValue({
      exported: 1,
      filled: 1,
      imported: { updated: ['flexbox'], skipped: [] },
    });

    await expect(service.start()).resolves.toMatchObject({ state: 'running' });
    await vi.waitFor(async () => {
      await expect(service.current()).resolves.toMatchObject({
        state: 'succeeded',
        total: 1,
      });
    });
  });

  it('returns 409 with current status when a job is already running', async () => {
    await acquireContentJobLock(dir);
    await expect(service.start()).rejects.toBeInstanceOf(HttpException);
    try {
      await service.start();
    } catch (error) {
      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(409);
      expect((error as HttpException).getResponse()).toMatchObject({
        state: 'running',
      });
    }
  });
});
