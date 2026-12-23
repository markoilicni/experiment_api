import { PrismaClient } from '@prisma/client';
import { parseImportTopicsArgs } from './import-topics-args.js';
import {
  formatImportTopicsReport,
  importTopics,
} from './import-topics-run.js';

/**
 * CLI entry: import catalog topics, optional lesson JSON, and local images.
 */
async function main(): Promise<void> {
  const args = parseImportTopicsArgs(process.argv.slice(2));
  const prisma = new PrismaClient();
  try {
    const report = await importTopics(prisma, args);
    console.log(formatImportTopicsReport(report));
    if (report.skipped.length > 0) {
      process.exitCode = 1;
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
