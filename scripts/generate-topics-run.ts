import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseTopicContentDraft } from '../src/topics/topic-content-parse.js';
import {
  assertAgentReady,
  defaultAgentRunner,
  runAgentFill,
  type AgentRunner,
} from './generate-topics-agent.js';
import type { GenerateTopicsArgs } from './generate-topics-args.js';

export type PendingTopic = {
  id: string;
  slug: string;
  [key: string]: unknown;
};

export type FilledTopic = {
  id: string;
  slug: string;
  content: unknown;
};

export type GenerateTopicsDeps = {
  runner?: AgentRunner;
  workspace?: string;
};

/**
 * Fills a pending export batch with the local agent CLI.
 * Does not write the database.
 * @param args - Parsed pending path, output directory, limit, and model.
 * @param deps - Optional agent runner and workspace for tests.
 */
export async function generateTopics(
  args: GenerateTopicsArgs,
  deps: GenerateTopicsDeps = {},
): Promise<FilledTopic[]> {
  const runner = deps.runner ?? defaultAgentRunner;
  const workspace = deps.workspace ?? process.cwd();
  const outDir = resolve(args.outDir);
  await mkdir(outDir, { recursive: true });

  const pending = await readPendingTopics(args.pendingPath);
  const batch = pending.slice(0, args.limit);
  await writeJson(resolve(outDir, 'batch.json'), batch);
  await writeJson(resolve(outDir, 'progress.json'), {
    remaining: batch.length,
    total: batch.length,
    currentSlug: batch[0]?.slug ?? null,
  });

  if (batch.length === 0) {
    await writeJson(resolve(outDir, 'filled.json'), []);
    return [];
  }

  await assertAgentReady(runner, workspace);
  await runAgentFill(runner, {
    workspace,
    model: args.model,
    prompt: buildGeneratePrompt(outDir),
  });

  const filled = await readFilledTopics(resolve(outDir, 'filled.json'), batch);
  await writeJson(resolve(outDir, 'progress.json'), {
    remaining: 0,
    total: batch.length,
    currentSlug: null,
  });
  return filled;
}

function buildGeneratePrompt(outDir: string): string {
  return [
    'Fill topic content for the pending batch.',
    `Output folder: ${outDir}`,
    'Read docs/topic-content/prompt-cli-fill.md and follow those agent instructions.',
    'Read docs/topic-content/README.md, docs/topic-content/schema.json, and docs/topic-content/example.json.',
    'Read batch.json in the output folder. Write filled.json, progress.json, and any teaching SVG files in that same folder.',
    'Do not edit the Nest app or the database.',
  ].join(' ');
}

async function readPendingTopics(pendingPath: string): Promise<PendingTopic[]> {
  const raw = JSON.parse(
    await readFile(resolve(pendingPath), 'utf8'),
  ) as unknown;
  if (!Array.isArray(raw)) {
    throw new Error('Pending JSON must be an array of topics');
  }
  return raw.map((row, index) => parsePendingTopic(row, index));
}

function parsePendingTopic(value: unknown, index: number): PendingTopic {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.slug !== 'string'
  ) {
    throw new Error(`Pending topic at index ${index} must include id and slug`);
  }
  if (!value.id.trim() || !value.slug.trim()) {
    throw new Error(`Pending topic at index ${index} must include id and slug`);
  }
  return { ...value, id: value.id, slug: value.slug };
}

async function readFilledTopics(
  filledPath: string,
  batch: PendingTopic[],
): Promise<FilledTopic[]> {
  let raw: unknown;
  try {
    raw = JSON.parse(await readFile(filledPath, 'utf8')) as unknown;
  } catch {
    throw new Error('Agent did not produce valid filled.json');
  }
  if (!Array.isArray(raw)) {
    throw new Error('filled.json must be an array of { id, slug, content }');
  }

  const filled = raw.map((row, index) => parseFilledTopic(row, index));
  if (filled.length !== batch.length) {
    throw new Error('filled.json must include every topic from the batch');
  }
  for (const [index, topic] of batch.entries()) {
    const row = filled[index];
    if (row.id !== topic.id || row.slug !== topic.slug) {
      throw new Error('filled.json ids and slugs must match the batch order');
    }
  }
  return filled;
}

function parseFilledTopic(value: unknown, index: number): FilledTopic {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.slug !== 'string'
  ) {
    throw new Error(
      `filled.json row ${index} must include id, slug, and content`,
    );
  }
  parseTopicContentDraft(value.content);
  return { id: value.id, slug: value.slug, content: value.content };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function writeJson(path: string, value: unknown): Promise<void> {
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}
