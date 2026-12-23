export type ImportTopicsArgs = {
  topicGroupSlug: string;
  catalogPath: string;
  topicDataDir?: string;
};

/**
 * Parses `import:topics` CLI flags and the catalog JSON path.
 * @param argv - Arguments after the node/tsx binary, including a leading `--`.
 */
export function parseImportTopicsArgs(argv: string[]): ImportTopicsArgs {
  const args = argv.filter((value) => value !== '--');
  let topicGroupSlug: string | undefined;
  let topicDataDir: string | undefined;
  const positionals: string[] = [];

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg.startsWith('--topic-group-slug=')) {
      topicGroupSlug = arg.slice('--topic-group-slug='.length);
      continue;
    }
    if (arg === '--topic-group-slug') {
      topicGroupSlug = args[index + 1];
      index += 1;
      continue;
    }
    if (arg.startsWith('--topic-data-dir=')) {
      topicDataDir = arg.slice('--topic-data-dir='.length);
      continue;
    }
    if (arg === '--topic-data-dir') {
      topicDataDir = args[index + 1];
      index += 1;
      continue;
    }
    if (arg.startsWith('-')) {
      throw new Error(`Unknown flag ${arg}`);
    }
    positionals.push(arg);
  }

  if (!topicGroupSlug?.trim()) {
    throw new Error('Provide --topic-group-slug');
  }
  if (positionals.length !== 1) {
    throw new Error('Provide the path to the catalog JSON file');
  }
  if (topicDataDir !== undefined && topicDataDir.trim().length === 0) {
    throw new Error('Provide a directory for --topic-data-dir');
  }

  return {
    topicGroupSlug: topicGroupSlug.trim(),
    catalogPath: positionals[0],
    ...(topicDataDir ? { topicDataDir: topicDataDir.trim() } : {}),
  };
}
