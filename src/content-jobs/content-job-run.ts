import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import {
  assertAgentReady,
  defaultAgentRunner,
  type AgentRunner,
} from './generate-topics-agent.js';
import { generateTopics } from './generate-topics-run.js';
import { exportTopics, type ExportTopicsPrisma } from './export-topics-run.js';
import {
  importTopicContent,
  type ImportTopicContentPrisma,
  type ImportTopicContentReport,
} from './import-topic-content-run.js';
import type { ContentJobArgs } from './content-job-args.js';
import {
  acquireContentJobLock,
  releaseContentJobLock,
} from './content-job-lock.js';

export type ContentJobPrisma = ExportTopicsPrisma & ImportTopicContentPrisma;

export type ContentJobResult = {
  exported: number;
  filled: number;
  imported: ImportTopicContentReport;
};

export type ContentJobDeps = {
  runner?: AgentRunner;
  workspace?: string;
  alreadyLocked?: boolean;
};

/**
 * Runs export, generate, and import for one content batch.
 * @param prisma - Prisma client or test double.
 * @param args - Work directory, batch limit, and model.
 * @param deps - Optional agent runner and workspace.
 */
export async function runContentJob(
  prisma: ContentJobPrisma,
  args: ContentJobArgs,
  deps: ContentJobDeps = {},
): Promise<ContentJobResult> {
  const runner = deps.runner ?? defaultAgentRunner;
  const workspace = deps.workspace ?? process.cwd();
  if (!deps.alreadyLocked) {
    await acquireContentJobLock(workspace);
  }
  try {
    await assertAgentReady(runner, workspace);
    const workDir = resolve(workspace, args.workDir);
    await mkdir(workDir, { recursive: true });
    const pendingPath = join(workDir, 'topics-pending.json');
    const filledDir = join(workDir, 'filled');

    const exported = await exportTopics(prisma, { outputPath: pendingPath });
    const filled = await generateTopics(
      {
        pendingPath,
        outDir: filledDir,
        limit: args.limit,
        model: args.model,
      },
      { runner, workspace },
    );
    const imported = await importTopicContent(prisma, { filledDir });
    if (imported.skipped.length > 0) {
      throw new Error(
        `Import skipped ${imported.skipped.length} filled topic(s)`,
      );
    }
    return {
      exported: exported.length,
      filled: filled.length,
      imported,
    };
  } finally {
    if (!deps.alreadyLocked) {
      await releaseContentJobLock(workspace);
    }
  }
}
