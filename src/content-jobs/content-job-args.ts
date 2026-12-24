import {
  GENERATE_TOPICS_DEFAULT_LIMIT,
  GENERATE_TOPICS_DEFAULT_MODEL,
  GENERATE_TOPICS_MAX_LIMIT,
} from './generate-topics-args.js';

export const CONTENT_JOB_DEFAULT_WORK_DIR = 'work/content-job';

export type ContentJobArgs = {
  workDir: string;
  limit: number;
  model: string;
};

/**
 * Parses `content:job` flags.
 * @param argv - Arguments after the node/tsx binary, including a leading `--`.
 */
export function parseContentJobArgs(argv: string[]): ContentJobArgs {
  const args = argv.filter((value) => value !== '--');
  let workDir = CONTENT_JOB_DEFAULT_WORK_DIR;
  let limit = GENERATE_TOPICS_DEFAULT_LIMIT;
  let model = GENERATE_TOPICS_DEFAULT_MODEL;

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg.startsWith('--work-dir=')) {
      workDir = parseWorkDir(arg.slice('--work-dir='.length));
      continue;
    }
    if (arg === '--work-dir') {
      workDir = parseWorkDir(args[index + 1]);
      index += 1;
      continue;
    }
    if (arg.startsWith('--limit=')) {
      limit = parseLimit(arg.slice('--limit='.length));
      continue;
    }
    if (arg === '--limit') {
      limit = parseLimit(args[index + 1]);
      index += 1;
      continue;
    }
    if (arg.startsWith('--model=')) {
      model = parseModel(arg.slice('--model='.length));
      continue;
    }
    if (arg === '--model') {
      model = parseModel(args[index + 1]);
      index += 1;
      continue;
    }
    if (arg.startsWith('-')) {
      throw new Error(`Unknown flag ${arg}`);
    }
    throw new Error(`Unexpected argument ${arg}`);
  }

  return { workDir, limit, model };
}

function parseWorkDir(raw: string | undefined): string {
  const value = raw?.trim() ?? '';
  if (!value) {
    throw new Error('Provide a directory for --work-dir');
  }
  return value;
}

function parseLimit(raw: string | undefined): number {
  const value = Number(raw);
  if (
    !Number.isInteger(value) ||
    value < 1 ||
    value > GENERATE_TOPICS_MAX_LIMIT
  ) {
    throw new Error(
      `--limit must be an integer from 1 to ${GENERATE_TOPICS_MAX_LIMIT}`,
    );
  }
  return value;
}

function parseModel(raw: string | undefined): string {
  const value = raw?.trim() ?? '';
  if (!value) {
    throw new Error('Provide a model id for --model');
  }
  return value;
}
