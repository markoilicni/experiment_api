import { parseGenerateTopicsArgs } from '../src/content-jobs/generate-topics-args.js';
import { generateTopics } from '../src/content-jobs/generate-topics-run.js';

/**
 * CLI entry: fill a pending topic batch with the local agent.
 */
async function main(): Promise<void> {
  const args = parseGenerateTopicsArgs(process.argv.slice(2));
  const filled = await generateTopics(args);
  console.log(`Filled ${filled.length} topics in ${args.outDir}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
