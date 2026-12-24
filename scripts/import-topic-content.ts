import { PrismaClient } from '@prisma/client';
import { parseImportTopicContentArgs } from './import-topic-content-args.js';
import {
  formatImportTopicContentReport,
  importTopicContent,
} from '../src/content-jobs/import-topic-content-run.js';

/**
 * CLI entry: write filled topic content and clear update flags.
 */
async function main(): Promise<void> {
  const args = parseImportTopicContentArgs(process.argv.slice(2));
  const prisma = new PrismaClient();
  try {
    const report = await importTopicContent(prisma, args);
    console.log(formatImportTopicContentReport(report));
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
