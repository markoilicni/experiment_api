import { BadRequestException } from '@nestjs/common';
import {
  TOPIC_IMAGE_FILE_NAME,
  absoluteTopicImageUrl,
  topicImageExists,
} from './topic-image-storage.js';

/** Probe for raw HTML tags / comments / processing instructions. */
export const RAW_HTML_PROBE = /<[a-zA-Z!/?]/;

export const TOPIC_CONTENT_SUMMARY_MAX = 500;
export const TOPIC_CONTENT_MARKDOWN_MAX = 100_000;
export const TOPIC_CONTENT_RESOURCE_MAX = 20;
export const TOPIC_CONTENT_RESOURCE_TITLE_MAX = 200;
export const TOPIC_CONTENT_RESOURCE_WHY_MAX = 500;
export const TOPIC_CONTENT_RESOURCE_URL_MAX = 2048;
export const TOPIC_CONTENT_IMAGE_MAX = 50;
export const TOPIC_CONTENT_IMAGE_ALT_MAX = 200;

const MARKDOWN_IMAGE = /!\[([^\]]*)\]\(([^)]+)\)/g;
const MARKDOWN_LINK = /(?<!!)\[[^\]]*\]\(([^)]+)\)/g;
const ASSET_PREFIX = '/api/v1/assets/topics/';

export type TopicContentImage = {
  name: string;
  alt?: string;
};

export type TopicContentResource = {
  title: string;
  url: string;
  why?: string;
};

export type TopicContentPayload = {
  summary: string;
  markdown: string;
  resources: TopicContentResource[];
  images?: TopicContentImage[];
};

/**
 * True when markdown still contains HTML after closed code is removed.
 * HTML inside a properly closed fence or inline span is allowed.
 * Unclosed fences or spans stay in the scan and are rejected when they
 * contain tag-like markup.
 * @param value - Markdown lesson body.
 */
export function containsRawHtml(value: string): boolean {
  return RAW_HTML_PROBE.test(stripClosedMarkdownCode(value));
}

/**
 * Removes properly closed fenced blocks and inline code spans.
 * Unclosed regions are left in place so the HTML probe can still see them.
 * @param markdown - Lesson body.
 */
export function stripClosedMarkdownCode(markdown: string): string {
  return stripClosedInlineCode(stripClosedFencedCode(markdown));
}

type FenceOpen = {
  char: '`' | '~';
  len: number;
};

function stripClosedFencedCode(markdown: string): string {
  const lines = markdown.split('\n');
  const kept: string[] = [];
  let index = 0;

  while (index < lines.length) {
    const open = readFenceOpen(lines[index] ?? '');
    if (!open) {
      kept.push(lines[index] ?? '');
      index += 1;
      continue;
    }

    const closeAt = findFenceClose(lines, index + 1, open);
    if (closeAt === -1) {
      kept.push(...lines.slice(index));
      break;
    }
    index = closeAt + 1;
  }

  return kept.join('\n');
}

function readFenceOpen(line: string): FenceOpen | null {
  const match = /^( {0,3})(`{3,}|~{3,})(.*)$/.exec(line);
  if (!match) {
    return null;
  }
  const fence = match[2] ?? '';
  const info = match[3] ?? '';
  if (fence.startsWith('`') && info.includes('`')) {
    return null;
  }
  return { char: fence.startsWith('`') ? '`' : '~', len: fence.length };
}

function findFenceClose(
  lines: string[],
  start: number,
  open: FenceOpen,
): number {
  for (let index = start; index < lines.length; index += 1) {
    if (isFenceClose(lines[index] ?? '', open)) {
      return index;
    }
  }
  return -1;
}

function isFenceClose(line: string, open: FenceOpen): boolean {
  const match = /^( {0,3})(`{3,}|~{3,})[ \t]*$/.exec(line);
  if (!match) {
    return false;
  }
  const fence = match[2] ?? '';
  return fence.startsWith(open.char) && fence.length >= open.len;
}

function stripClosedInlineCode(text: string): string {
  let result = '';
  let index = 0;

  while (index < text.length) {
    if (text[index] !== '`') {
      result += text[index];
      index += 1;
      continue;
    }

    const openLen = countBackticks(text, index);
    const closeAt = findInlineClose(text, index + openLen, openLen);
    if (closeAt === -1) {
      result += text.slice(index);
      break;
    }
    index = closeAt + openLen;
  }

  return result;
}

function countBackticks(text: string, start: number): number {
  let length = 0;
  while (text[start + length] === '`') {
    length += 1;
  }
  return length;
}

function findInlineClose(text: string, start: number, openLen: number): number {
  let index = start;
  while (index < text.length) {
    if (text[index] !== '`') {
      index += 1;
      continue;
    }
    const length = countBackticks(text, index);
    if (length === openLen) {
      return index;
    }
    index += length;
  }
  return -1;
}

/**
 * True when `value` is an absolute https URL.
 * @param value - Candidate URL.
 */
export function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * True when `name` matches the stored topic image filename pattern.
 * @param name - Client-facing asset file name.
 */
export function isSafeTopicImageName(name: string): boolean {
  return TOPIC_IMAGE_FILE_NAME.test(name);
}

/**
 * First destination token from a Markdown `](...)` target, ignoring titles.
 * @param raw - Text inside the parentheses.
 */
export function markdownDestination(raw: string): string {
  const value = raw.trim();
  if (value.startsWith('<')) {
    const end = value.indexOf('>');
    return end === -1 ? value.slice(1) : value.slice(1, end);
  }
  const match = /^(\S+)/.exec(value);
  return match ? match[1] : value;
}

/**
 * Reads a stored `{slug}-{n}` name from a Markdown image destination.
 * Accepts the bare name, the relative asset path, or an absolute asset URL.
 * @param destination - Markdown image target.
 * @returns Stored file name, or null when the target is not a topic asset.
 */
export function storedTopicImageName(destination: string): string | null {
  const value = destination.trim();
  if (isSafeTopicImageName(value)) {
    return value;
  }
  if (value.startsWith(ASSET_PREFIX)) {
    return safeAssetPathName(value.slice(ASSET_PREFIX.length));
  }
  try {
    const url = new URL(value);
    if (!url.pathname.startsWith(ASSET_PREFIX)) {
      return null;
    }
    return safeAssetPathName(url.pathname.slice(ASSET_PREFIX.length));
  } catch {
    return null;
  }
}

function safeAssetPathName(name: string): string | null {
  if (name.includes('/') || !isSafeTopicImageName(name)) {
    return null;
  }
  return name;
}

/**
 * Rewrites Markdown image destinations to stored `{slug}-{n}` names.
 * Unknown targets are left unchanged so integrity checks can reject them.
 * @param markdown - Lesson body from a write or import payload.
 */
export function normalizeMarkdownImageDestinations(markdown: string): string {
  return markdown.replace(MARKDOWN_IMAGE, (full, alt: string, rawDest: string) => {
    const name = storedTopicImageName(markdownDestination(rawDest));
    return name ? `![${alt}](${name})` : full;
  });
}

/**
 * Rewrites stored Markdown image names to absolute API asset URLs.
 * @param markdown - Stored lesson body.
 * @param origin - Public API origin used in the rewritten URLs.
 */
export function presentMarkdownImageDestinations(
  markdown: string,
  origin?: string,
): string {
  return markdown.replace(MARKDOWN_IMAGE, (full, alt: string, rawDest: string) => {
    const name = storedTopicImageName(markdownDestination(rawDest));
    return name ? `![${alt}](${absoluteTopicImageUrl(name, origin)})` : full;
  });
}

/**
 * Copies content with Markdown image destinations stored as file names.
 * @param content - Write payload after DTO validation.
 */
export function normalizeTopicContentForStorage(
  content: TopicContentPayload,
): TopicContentPayload {
  return {
    ...content,
    markdown: normalizeMarkdownImageDestinations(content.markdown),
  };
}

/**
 * Presents stored topic JSON with Markdown image names rewritten for clients.
 * Non-object or markdown-less values are returned unchanged.
 * @param content - `Topic.content` from Prisma.
 */
export function presentTopicContent(content: unknown): unknown {
  if (!isContentRecord(content) || typeof content.markdown !== 'string') {
    return content;
  }
  return {
    ...content,
    markdown: presentMarkdownImageDestinations(content.markdown),
  };
}

function isContentRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Rejects content that DTO rules cannot fully express, or that the service
 * must re-check before persist. Call after {@link normalizeTopicContentForStorage}.
 * @param content - Non-null topic content with stored image names.
 * @param topicSlug - Slug that will be stored for this topic.
 */
export function assertTopicContentIntegrity(
  content: TopicContentPayload,
  topicSlug: string,
): void {
  if (containsRawHtml(content.markdown)) {
    throw new BadRequestException(
      'markdown must not contain raw HTML outside closed code',
    );
  }

  for (const resource of content.resources) {
    if (!isHttpsUrl(resource.url)) {
      throw new BadRequestException('Resource URLs must use https');
    }
  }

  const declared = new Set<string>();
  for (const image of content.images ?? []) {
    assertTopicOwnedImage(image.name, topicSlug);
    declared.add(image.name);
  }

  assertMarkdownImages(content.markdown, topicSlug, declared);
  assertMarkdownLinks(content.markdown);
}

function assertTopicOwnedImage(name: string, topicSlug: string): void {
  if (!isSafeTopicImageName(name)) {
    throw new BadRequestException('Invalid topic image file name');
  }
  if (!name.startsWith(`${topicSlug}-`)) {
    throw new BadRequestException('Image names must belong to this topic slug');
  }
  if (!topicImageExists(name)) {
    throw new BadRequestException(`Topic image ${name} is not uploaded`);
  }
}

function assertMarkdownImages(
  markdown: string,
  topicSlug: string,
  declared: Set<string>,
): void {
  for (const match of markdown.matchAll(MARKDOWN_IMAGE)) {
    const destination = markdownDestination(match[2] ?? '');
    const name = storedTopicImageName(destination);
    if (!name || destination !== name) {
      throw new BadRequestException(
        'Markdown images must use the stored topic image name',
      );
    }
    assertTopicOwnedImage(name, topicSlug);
    if (!declared.has(name)) {
      throw new BadRequestException(
        'Markdown images must be listed in content.images',
      );
    }
  }
}

function assertMarkdownLinks(markdown: string): void {
  for (const match of markdown.matchAll(MARKDOWN_LINK)) {
    const destination = markdownDestination(match[1] ?? '');
    if (!isHttpsUrl(destination)) {
      throw new BadRequestException('Markdown links must use https');
    }
  }
}
