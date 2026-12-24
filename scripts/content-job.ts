import { PrismaClient } from '@prisma/client';
import { parseContentJobArgs } from '../src/content-jobs/content-job-args.js';
import { runContentJob } from '../src/content-jobs/content-job-run.js';

/**
 * CLI entry: export pending topics, generate a batch, and import content.
 */
async function main(): Promise<void> {
  const args = parseContentJobArgs(process.argv.slice(2));
  const prisma = new PrismaClient();
  try {
    const result = await runContentJob(prisma, args);
    console.log(
      `Exported ${result.exported}, filled ${result.filled}, imported ${result.imported.updated.length}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
