export type ExportTopicsArgs = {
  outputPath: string;
};

/**
 * Parses `export:topics` CLI arguments and the output JSON path.
 * @param argv - Arguments after the node/tsx binary, including a leading `--`.
 */
export function parseExportTopicsArgs(argv: string[]): ExportTopicsArgs {
  const args = argv.filter((value) => value !== '--');
  const positionals: string[] = [];

  for (const arg of args) {
    if (arg.startsWith('-')) {
      throw new Error(`Unknown flag ${arg}`);
    }
    positionals.push(arg);
  }

  if (positionals.length !== 1 || !positionals[0]?.trim()) {
    throw new Error('Provide the path to the output JSON file');
  }

  return { outputPath: positionals[0] };
}
