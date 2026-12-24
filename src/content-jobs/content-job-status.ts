import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { CONTENT_JOB_DEFAULT_WORK_DIR } from './content-job-args.js';
import { isContentJobRunning } from './content-job-lock.js';

export type ContentJobState = 'idle' | 'running' | 'succeeded' | 'failed';

export type ContentJobStatus = {
  state: ContentJobState;
  remaining: number;
  total: number;
  currentSlug: string | null;
  error: string | null;
};

const IDLE_STATUS: ContentJobStatus = {
  state: 'idle',
  remaining: 0,
  total: 0,
  currentSlug: null,
  error: null,
};

/**
 * Directory that holds job scratch files and the last status snapshot.
 * @param cwd - API package root.
 */
export function contentJobWorkDir(cwd = process.cwd()): string {
  return resolve(cwd, CONTENT_JOB_DEFAULT_WORK_DIR);
}

/**
 * Reads the current or last content job status.
 * @param cwd - API package root.
 */
export async function readContentJobStatus(
  cwd = process.cwd(),
): Promise<ContentJobStatus> {
  const workDir = contentJobWorkDir(cwd);
  const stored = await readStatusFile(workDir);
  if (await isContentJobRunning(cwd)) {
    const progress = await readProgressFile(workDir);
    return {
      state: 'running',
      remaining: progress?.remaining ?? stored?.remaining ?? 0,
      total: progress?.total ?? stored?.total ?? 0,
      currentSlug: progress?.currentSlug ?? stored?.currentSlug ?? null,
      error: null,
    };
  }
  return stored ?? IDLE_STATUS;
}

/**
 * Writes the last content job status snapshot.
 * @param status - Status body returned by the API.
 * @param cwd - API package root.
 */
export async function writeContentJobStatus(
  status: ContentJobStatus,
  cwd = process.cwd(),
): Promise<void> {
  const workDir = contentJobWorkDir(cwd);
  await mkdir(workDir, { recursive: true });
  await writeFile(
    join(workDir, 'status.json'),
    `${JSON.stringify(status, null, 2)}\n`,
    'utf8',
  );
}

async function readStatusFile(
  workDir: string,
): Promise<ContentJobStatus | null> {
  return readJsonFile(join(workDir, 'status.json'), isContentJobStatus);
}

async function readProgressFile(workDir: string): Promise<{
  remaining: number;
  total: number;
  currentSlug: string | null;
} | null> {
  return readJsonFile(join(workDir, 'filled', 'progress.json'), isProgress);
}

async function readJsonFile<T>(
  path: string,
  guard: (value: unknown) => value is T,
): Promise<T | null> {
  try {
    const raw = JSON.parse(await readFile(path, 'utf8')) as unknown;
    return guard(raw) ? raw : null;
  } catch {
    return null;
  }
}

function isContentJobStatus(value: unknown): value is ContentJobStatus {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const row = value as ContentJobStatus;
  return (
    ['idle', 'running', 'succeeded', 'failed'].includes(row.state) &&
    typeof row.remaining === 'number' &&
    typeof row.total === 'number'
  );
}

function isProgress(value: unknown): value is {
  remaining: number;
  total: number;
  currentSlug: string | null;
} {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const row = value as { remaining?: unknown; total?: unknown };
  return typeof row.remaining === 'number' && typeof row.total === 'number';
}
