import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

export const CONTENT_JOB_LOCK_PATH = '.content-job.lock';

type LockPayload = {
  pid: number;
  startedAt: string;
};

/**
 * Absolute path of the process-wide content job lock.
 * @param cwd - API package root.
 */
export function contentJobLockPath(cwd = process.cwd()): string {
  return resolve(cwd, CONTENT_JOB_LOCK_PATH);
}

/**
 * True when a live process still holds the content job lock.
 * @param cwd - API package root.
 */
export async function isContentJobRunning(
  cwd = process.cwd(),
): Promise<boolean> {
  const lock = await readLock(contentJobLockPath(cwd));
  return lock !== null && isPidAlive(lock.pid);
}

/**
 * Creates the lock or throws when another live job holds it.
 * Stale locks from dead processes are replaced.
 * @param cwd - API package root.
 */
export async function acquireContentJobLock(
  cwd = process.cwd(),
): Promise<void> {
  const path = contentJobLockPath(cwd);
  await mkdir(dirname(path), { recursive: true });
  if (await isContentJobRunning(cwd)) {
    throw new Error('A content job is already running');
  }
  const payload: LockPayload = {
    pid: process.pid,
    startedAt: new Date().toISOString(),
  };
  await writeFile(path, `${JSON.stringify(payload)}\n`, 'utf8');
}

/**
 * Removes the lock file when this process owns it.
 * @param cwd - API package root.
 */
export async function releaseContentJobLock(
  cwd = process.cwd(),
): Promise<void> {
  const path = contentJobLockPath(cwd);
  const lock = await readLock(path);
  if (lock && lock.pid !== process.pid) {
    return;
  }
  try {
    await unlink(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      throw error;
    }
  }
}

async function readLock(path: string): Promise<LockPayload | null> {
  try {
    const raw = JSON.parse(await readFile(path, 'utf8')) as unknown;
    if (
      typeof raw === 'object' &&
      raw !== null &&
      typeof (raw as LockPayload).pid === 'number'
    ) {
      return raw as LockPayload;
    }
    return null;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return null;
    }
    return null;
  }
}

function isPidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}
