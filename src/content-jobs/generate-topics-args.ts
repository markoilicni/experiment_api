export const GENERATE_TOPICS_DEFAULT_LIMIT = 10;
export const GENERATE_TOPICS_MAX_LIMIT = 20;
export const GENERATE_TOPICS_DEFAULT_MODEL = 'auto';

export type GenerateTopicsArgs = {
  pendingPath: string;
  outDir: string;
  limit: number;
  model: string;
};

/**
 * Parses `generate:topics` paths and optional `--limit` / `--model`.
 * @param argv - Arguments after the node/tsx binary, including a leading `--`.
 */
export function parseGenerateTopicsArgs(argv: string[]): GenerateTopicsArgs {
  const args = argv.filter((value) => value !== '--');
  let limit = GENERATE_TOPICS_DEFAULT_LIMIT;
  let model = GENERATE_TOPICS_DEFAULT_MODEL;
  const positionals: string[] = [];

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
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
    positionals.push(arg);
  }

  if (positionals.length !== 2) {
    throw new Error('Provide the pending JSON path and the output directory');
  }

  return {
    pendingPath: positionals[0],
    outDir: positionals[1],
    limit,
    model,
  };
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
