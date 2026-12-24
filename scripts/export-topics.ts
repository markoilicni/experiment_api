import { PrismaClient } from '@prisma/client';
import { parseExportTopicsArgs } from './export-topics-args.js';
import { exportTopics } from '../src/content-jobs/export-topics-run.js';

/**
 * CLI entry: export topics that still need content work.
 */
async function main(): Promise<void> {
  const args = parseExportTopicsArgs(process.argv.slice(2));
  const prisma = new PrismaClient();
  try {
    const exported = await exportTopics(prisma, args);
    console.log(`Exported ${exported.length} topics to ${args.outputPath}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
