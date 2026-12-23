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
 * True when the string contains a raw HTML tag-like sequence.
 * @param value - Markdown or other stored text.
 */
export function containsRawHtml(value: string): boolean {
  return RAW_HTML_PROBE.test(value);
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
    throw new BadRequestException('markdown must not contain raw HTML');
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
