export type ImportTopicContentArgs = {
  filledDir: string;
};

/**
 * Parses `import:topic-content` and the filled output directory.
 * @param argv - Arguments after the node/tsx binary, including a leading `--`.
 */
export function parseImportTopicContentArgs(
  argv: string[],
): ImportTopicContentArgs {
  const args = argv.filter((value) => value !== '--');
  const positionals: string[] = [];

  for (const arg of args) {
    if (arg.startsWith('-')) {
      throw new Error(`Unknown flag ${arg}`);
    }
    positionals.push(arg);
  }

  if (positionals.length !== 1 || !positionals[0]?.trim()) {
    throw new Error('Provide the filled content directory');
  }

  return { filledDir: positionals[0] };
}
