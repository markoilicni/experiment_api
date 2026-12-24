import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  acquireContentJobLock,
  contentJobLockPath,
  isContentJobRunning,
  releaseContentJobLock,
} from './content-job-lock.js';

describe('content job lock', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'content-job-lock-'));
  });

  afterEach(async () => {
    await releaseContentJobLock(dir);
    await rm(dir, { recursive: true, force: true });
  });

  it('acquires and releases a lock for this process', async () => {
    await acquireContentJobLock(dir);
    expect(await isContentJobRunning(dir)).toBe(true);
    await releaseContentJobLock(dir);
    expect(await isContentJobRunning(dir)).toBe(false);
  });

  it('rejects a second acquire while this process holds the lock', async () => {
    await acquireContentJobLock(dir);
    await expect(acquireContentJobLock(dir)).rejects.toThrow(/already running/);
  });

  it('replaces a stale lock from a dead pid', async () => {
    await writeFile(
      contentJobLockPath(dir),
      `${JSON.stringify({ pid: 999999, startedAt: '2026-12-01T00:00:00.000Z' })}\n`,
    );
    await acquireContentJobLock(dir);
    expect(await isContentJobRunning(dir)).toBe(true);
  });
});
