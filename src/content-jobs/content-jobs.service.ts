import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  CONTENT_JOB_DEFAULT_WORK_DIR,
  parseContentJobArgs,
} from './content-job-args.js';
import {
  acquireContentJobLock,
  isContentJobRunning,
  releaseContentJobLock,
} from './content-job-lock.js';
import { runContentJob } from './content-job-run.js';
import {
  readContentJobStatus,
  writeContentJobStatus,
  type ContentJobStatus,
} from './content-job-status.js';

@Injectable()
export class ContentJobsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Returns the current or last content job status.
   */
  current(): Promise<ContentJobStatus> {
    return readContentJobStatus();
  }

  /**
   * Starts the OS content job when no job is active.
   * The pipeline runs in the background after the lock is taken.
   */
  async start(): Promise<ContentJobStatus> {
    if (await isContentJobRunning()) {
      throw new HttpException(await this.current(), HttpStatus.CONFLICT);
    }
    try {
      await acquireContentJobLock();
    } catch {
      throw new HttpException(await this.current(), HttpStatus.CONFLICT);
    }

    const running: ContentJobStatus = {
      state: 'running',
      remaining: 0,
      total: 0,
      currentSlug: null,
      error: null,
    };
    await writeContentJobStatus(running);
    void this.runLockedJob();
    return running;
  }

  private async runLockedJob(): Promise<void> {
    try {
      const result = await runContentJob(
        this.prisma,
        parseContentJobArgs(['--work-dir', CONTENT_JOB_DEFAULT_WORK_DIR]),
        { alreadyLocked: true },
      );
      await releaseContentJobLock();
      await writeContentJobStatus({
        state: 'succeeded',
        remaining: 0,
        total: result.filled,
        currentSlug: null,
        error: null,
      });
    } catch (error) {
      await releaseContentJobLock();
      await writeContentJobStatus({
        state: 'failed',
        remaining: 0,
        total: 0,
        currentSlug: null,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
}
