import { readFile } from 'node:fs/promises';
import { isAbsolute, relative, resolve } from 'node:path';
import {
  parseTopicContentDraft,
  parseTopicContentPayload,
} from '../topics/topic-content-parse.js';
import {
  assertTopicContentIntegrity,
  markdownDestination,
  normalizeTopicContentForStorage,
  storedTopicImageName,
  type TopicContentImage,
  type TopicContentPayload,
} from '../topics/topic-content-security.js';
import { saveTopicImageFile } from '../topics/topic-image-storage.js';

const MARKDOWN_IMAGE = /!\[([^\]]*)\]\(([^)]+)\)/g;
const LOCAL_IMAGE_NAME = /^[A-Za-z0-9._-]+\.(?:svg|png|jpe?g)$/i;

/**
 * Loads `{slug}.json`, copies local Markdown images into assets, and validates
 * the stored content payload.
 * @param raw - Parsed lesson JSON.
 * @param topicSlug - Topic slug used for stored image names.
 * @param dataDir - Directory that holds the lesson JSON and local images.
 */
export async function prepareImportedTopicContent(
  raw: unknown,
  topicSlug: string,
  dataDir: string,
): Promise<TopicContentPayload> {
  const draft = parseTopicContentDraft(raw);
  const localToStored = new Map<string, string>();

  for (const destination of markdownImageDestinations(draft.markdown)) {
    await rememberImage(destination, topicSlug, dataDir, localToStored);
  }
  for (const image of draft.images ?? []) {
    await rememberImage(image.name, topicSlug, dataDir, localToStored);
  }

  const markdown = rewriteMarkdownImages(draft.markdown, localToStored);
  const images = collectStoredImages(draft, markdown, localToStored);
  const stored = normalizeTopicContentForStorage({
    summary: draft.summary,
    markdown,
    resources: draft.resources,
    ...(images.length > 0 ? { images } : {}),
  });
  const payload = parseTopicContentPayload(stored);
  assertTopicContentIntegrity(payload, topicSlug);
  return payload;
}

async function rememberImage(
  destination: string,
  topicSlug: string,
  dataDir: string,
  localToStored: Map<string, string>,
): Promise<void> {
  if (storedTopicImageName(destination)) {
    return;
  }
  const localName = localImageFileName(destination);
  if (!localName) {
    throw new Error(`Markdown image ${destination} is not a local topic image`);
  }
  if (localToStored.has(localName)) {
    return;
  }
  const filePath = resolveLocalImagePath(dataDir, localName);
  let buffer: Buffer;
  try {
    buffer = await readFile(filePath);
  } catch {
    throw new Error(
      `Local image ${localName} is missing from the data directory`,
    );
  }
  const saved = await saveTopicImageFile(topicSlug, buffer);
  localToStored.set(localName, saved.name);
}

function collectStoredImages(
  draft: { markdown: string; images?: Array<{ name: string; alt?: string }> },
  markdown: string,
  localToStored: Map<string, string>,
): TopicContentImage[] {
  const images = new Map<string, TopicContentImage>();
  for (const image of draft.images ?? []) {
    const name =
      storedTopicImageName(image.name) ?? localToStored.get(image.name);
    if (!name) {
      throw new Error(
        `Image ${image.name} is not a stored or local topic image`,
      );
    }
    images.set(name, image.alt ? { name, alt: image.alt } : { name });
  }
  for (const match of markdown.matchAll(MARKDOWN_IMAGE)) {
    const name = storedTopicImageName(markdownDestination(match[2] ?? ''));
    if (!name || images.has(name)) {
      continue;
    }
    const alt = match[1]?.trim();
    images.set(name, alt ? { name, alt } : { name });
  }
  return [...images.values()];
}

function rewriteMarkdownImages(
  markdown: string,
  localToStored: Map<string, string>,
): string {
  return markdown.replace(
    MARKDOWN_IMAGE,
    (full, alt: string, rawDest: string) => {
      const destination = markdownDestination(rawDest);
      const stored = storedTopicImageName(destination);
      if (stored) {
        return `![${alt}](${stored})`;
      }
      const localName = localImageFileName(destination);
      const mapped = localName ? localToStored.get(localName) : undefined;
      return mapped ? `![${alt}](${mapped})` : full;
    },
  );
}

function markdownImageDestinations(markdown: string): string[] {
  return [...markdown.matchAll(MARKDOWN_IMAGE)].map((match) =>
    markdownDestination(match[2] ?? ''),
  );
}

function localImageFileName(destination: string): string | null {
  const value = destination.trim().replace(/^\.\//, '');
  return LOCAL_IMAGE_NAME.test(value) ? value : null;
}

function resolveLocalImagePath(dataDir: string, fileName: string): string {
  const resolvedDir = resolve(dataDir);
  const resolvedFile = resolve(resolvedDir, fileName);
  const relativePath = relative(resolvedDir, resolvedFile);
  if (relativePath.startsWith('..') || isAbsolute(relativePath)) {
    throw new Error(
      `Local image ${fileName} must stay inside the data directory`,
    );
  }
  return resolvedFile;
}
