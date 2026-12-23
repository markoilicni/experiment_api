import { BadRequestException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { mkdir, readdir, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';

export const TOPIC_IMAGE_MAX_BYTES = 2 * 1024 * 1024;

export type TopicImageKind = 'svg' | 'png' | 'jpg';

const JPEG_SIGNATURE = Buffer.from([0xff, 0xd8, 0xff]);
const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

export const TOPIC_IMAGE_FILE_NAME =
  /^[a-z0-9]+(?:-[a-z0-9]+)*-\d+\.(?:svg|png|jpg)$/;

/** Assets root under the process cwd (lazy so tests can mock cwd). */
export function topicImagesDir(): string {
  return join(process.cwd(), 'assets', 'topics');
}

/**
 * Detects SVG, PNG, or JPEG from magic bytes / SVG text prologue.
 * @param buffer - Uploaded file bytes.
 * @returns Detected kind.
 */
export function detectTopicImageKind(buffer: Buffer): TopicImageKind {
  if (buffer.length >= 3 && buffer.subarray(0, 3).equals(JPEG_SIGNATURE)) {
    return 'jpg';
  }
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    return 'png';
  }
  if (looksLikeSvg(buffer)) {
    return 'svg';
  }
  throw new BadRequestException('Topic image must be SVG, PNG, or JPEG');
}

const SVG_EVENT_HANDLER = /on\w+\s*=/i;

/**
 * True when SVG text contains script, javascript: URLs, or event handlers.
 * Scans the full document, not only the prologue.
 * @param text - Decoded SVG markup.
 */
export function svgHasDangerousMarkup(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    lower.includes('<script') ||
    lower.includes('javascript:') ||
    SVG_EVENT_HANDLER.test(text)
  );
}

/**
 * Response headers for a served topic image.
 * SVG gets a strict CSP; every image gets nosniff.
 * @param contentType - Detected MIME type.
 */
export function topicImageServeHeaders(
  contentType: string,
): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
  };
  if (contentType === 'image/svg+xml') {
    headers['Content-Security-Policy'] =
      "default-src 'none'; style-src 'unsafe-inline'; sandbox";
  }
  return headers;
}

function looksLikeSvg(buffer: Buffer): boolean {
  const text = buffer.toString('utf8').replace(/^\uFEFF/, '');
  const head = text.trimStart().slice(0, 512).toLowerCase();
  if (!(head.startsWith('<?xml') || head.startsWith('<svg'))) {
    return false;
  }
  if (svgHasDangerousMarkup(text)) {
    throw new BadRequestException('SVG content is not allowed');
  }
  return head.includes('<svg');
}

/**
 * Ensures the topic images directory exists.
 */
export async function ensureTopicImagesDir(): Promise<void> {
  await mkdir(topicImagesDir(), { recursive: true });
}

/**
 * Next free positive counter for `{slug}-{n}.{ext}` under the assets folder.
 * @param topicSlug - Topic slug used as the filename prefix.
 */
export async function nextTopicImageCounter(
  topicSlug: string,
): Promise<number> {
  await ensureTopicImagesDir();
  const files = await readdir(topicImagesDir());
  const pattern = new RegExp(
    `^${escapeRegExp(topicSlug)}-(\\d+)\\.(?:svg|png|jpg)$`,
  );
  let max = 0;
  for (const name of files) {
    const match = pattern.exec(name);
    if (!match) continue;
    const value = Number(match[1]);
    if (value > max) max = value;
  }
  return max + 1;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Saves a topic image as `{slug}-{n}.{ext}` and returns the public name/url.
 * @param topicSlug - Topic slug used in the filename.
 * @param buffer - Raw upload bytes.
 */
export async function saveTopicImageFile(
  topicSlug: string,
  buffer: Buffer,
): Promise<{ name: string; url: string; contentType: string; size: number }> {
  if (buffer.length > TOPIC_IMAGE_MAX_BYTES) {
    throw new BadRequestException('Topic image must be at most 2 MB');
  }
  const kind = detectTopicImageKind(buffer);
  const counter = await nextTopicImageCounter(topicSlug);
  const name = `${topicSlug}-${counter}.${kind}`;
  await writeFile(join(topicImagesDir(), name), buffer);
  return {
    name,
    url: publicTopicImageUrl(name),
    contentType: contentTypeForKind(kind),
    size: buffer.length,
  };
}

export function contentTypeForKind(kind: TopicImageKind): string {
  if (kind === 'jpg') return 'image/jpeg';
  if (kind === 'png') return 'image/png';
  return 'image/svg+xml';
}

/**
 * Validates a client-facing asset filename (no path traversal).
 * @param fileName - Route param.
 */
export function assertSafeTopicImageName(fileName: string): string {
  if (!TOPIC_IMAGE_FILE_NAME.test(fileName)) {
    throw new BadRequestException('Invalid topic image file name');
  }
  return fileName;
}

/**
 * Absolute path for a stored topic image, if present.
 * @param fileName - Safe stored file name.
 */
export function topicImagePath(fileName: string): string {
  return join(topicImagesDir(), assertSafeTopicImageName(fileName));
}

export function topicImageExists(fileName: string): boolean {
  return existsSync(topicImagePath(fileName));
}

export function openTopicImageStream(fileName: string): Readable {
  return createReadStream(topicImagePath(fileName));
}

/**
 * Builds a weak ETag from size and mtime.
 * @param fileName - Safe stored file name.
 */
export async function topicImageEtag(fileName: string): Promise<string> {
  const info = await stat(topicImagePath(fileName));
  const raw = `${info.size}-${info.mtimeMs}`;
  return `"${createHash('sha1').update(raw).digest('hex')}"`;
}

export function publicTopicImageUrl(fileName: string): string {
  return `/api/v1/assets/topics/${fileName}`;
}

/**
 * Public origin used when rewriting stored Markdown image names on read.
 * `PUBLIC_API_ORIGIN` wins; otherwise `http://localhost:$PORT` (default 3000).
 */
export function publicApiOrigin(): string {
  const configured = process.env.PUBLIC_API_ORIGIN?.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  const port = process.env.PORT?.trim() || '3000';
  return `http://localhost:${port}`;
}

/**
 * Absolute GET URL for a stored topic image on the configured API origin.
 * @param fileName - Stored `{slug}-{n}` file name.
 * @param origin - API origin; defaults to {@link publicApiOrigin}.
 */
export function absoluteTopicImageUrl(
  fileName: string,
  origin = publicApiOrigin(),
): string {
  return `${origin.replace(/\/+$/, '')}${publicTopicImageUrl(fileName)}`;
}

export function kindFromFileName(fileName: string): TopicImageKind {
  const ext = fileName.split('.').pop();
  if (ext === 'jpg' || ext === 'png' || ext === 'svg') {
    return ext;
  }
  throw new BadRequestException('Invalid topic image file name');
}
