import { BadRequestException } from '@nestjs/common';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  TOPIC_IMAGE_MAX_BYTES,
  absoluteTopicImageUrl,
  assertSafeTopicImageName,
  detectTopicImageKind,
  nextTopicImageCounter,
  publicApiOrigin,
  saveTopicImageFile,
  svgHasDangerousMarkup,
  topicImageEtag,
  topicImageServeHeaders,
} from './topic-image-storage.js';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00,
]);
const SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>');

describe('detectTopicImageKind', () => {
  it('accepts jpeg, png, and svg', () => {
    expect(detectTopicImageKind(JPEG)).toBe('jpg');
    expect(detectTopicImageKind(PNG)).toBe('png');
    expect(detectTopicImageKind(SVG)).toBe('svg');
  });

  it('rejects other bytes and scripted svg', () => {
    expect(() => detectTopicImageKind(Buffer.from('hello'))).toThrow(
      BadRequestException,
    );
    expect(() =>
      detectTopicImageKind(Buffer.from('<svg><script>alert(1)</script></svg>')),
    ).toThrow(BadRequestException);
  });

  it('rejects script, javascript URLs, and handlers after the prologue', () => {
    const pad = '<!--' + 'x'.repeat(520) + '-->';
    expect(() =>
      detectTopicImageKind(
        Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg">${pad}<script>alert(1)</script></svg>`,
        ),
      ),
    ).toThrow(BadRequestException);
    expect(() =>
      detectTopicImageKind(
        Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg">${pad}<a href="javascript:alert(1)">x</a></svg>`,
        ),
      ),
    ).toThrow(BadRequestException);
    expect(() =>
      detectTopicImageKind(
        Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg">${pad}<rect onload="alert(1)" /></svg>`,
        ),
      ),
    ).toThrow(BadRequestException);
  });

  it('accepts a clean svg with markup after the prologue', () => {
    const pad = '<!--' + 'x'.repeat(520) + '-->';
    expect(
      detectTopicImageKind(
        Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg">${pad}<rect width="1" height="1" /></svg>`,
        ),
      ),
    ).toBe('svg');
  });
});

describe('svgHasDangerousMarkup', () => {
  it('flags delayed payloads case-insensitively', () => {
    expect(svgHasDangerousMarkup('<svg></svg>')).toBe(false);
    expect(svgHasDangerousMarkup('<svg><SCRIPT></SCRIPT></svg>')).toBe(true);
    expect(svgHasDangerousMarkup('<svg ONLOAD="x"></svg>')).toBe(true);
  });
});

describe('topicImageServeHeaders', () => {
  it('adds CSP only for svg and nosniff for every image', () => {
    expect(topicImageServeHeaders('image/png')).toEqual({
      'X-Content-Type-Options': 'nosniff',
    });
    expect(topicImageServeHeaders('image/svg+xml')).toEqual({
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy':
        "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    });
  });
});

describe('assertSafeTopicImageName', () => {
  it('accepts counter filenames and rejects traversal', () => {
    expect(assertSafeTopicImageName('closures-1.png')).toBe('closures-1.png');
    expect(() => assertSafeTopicImageName('../etc/passwd')).toThrow(
      BadRequestException,
    );
    expect(() => assertSafeTopicImageName('closures-1.gif')).toThrow(
      BadRequestException,
    );
  });
});

describe('topic image counters and etag', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'topic-img-'));
    vi.spyOn(process, 'cwd').mockReturnValue(dir);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await rm(dir, { recursive: true, force: true });
  });

  it('assigns the next free counter per slug', async () => {
    const assets = join(dir, 'assets', 'topics');
    await writeFile(join(dir, 'placeholder'), '');
    expect(await nextTopicImageCounter('closures')).toBe(1);

    const first = await saveTopicImageFile('closures', PNG);
    expect(first.name).toBe('closures-1.png');
    expect(first.url).toBe('/api/v1/assets/topics/closures-1.png');

    await writeFile(join(assets, 'closures-3.svg'), SVG);
    expect(await nextTopicImageCounter('closures')).toBe(4);

    const second = await saveTopicImageFile('closures', JPEG);
    expect(second.name).toBe('closures-4.jpg');
  });

  it('rejects oversized uploads', async () => {
    const oversized = Buffer.alloc(TOPIC_IMAGE_MAX_BYTES + 1);
    oversized[0] = 0xff;
    oversized[1] = 0xd8;
    oversized[2] = 0xff;
    await expect(saveTopicImageFile('x', oversized)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('builds a stable etag from size and mtime', async () => {
    const saved = await saveTopicImageFile('etag-topic', PNG);
    const first = await topicImageEtag(saved.name);
    const second = await topicImageEtag(saved.name);
    expect(first).toBe(second);
    expect(first.startsWith('"')).toBe(true);
  });
});

describe('publicApiOrigin', () => {
  const originalOrigin = process.env.PUBLIC_API_ORIGIN;
  const originalPort = process.env.PORT;

  afterEach(() => {
    if (originalOrigin === undefined) {
      delete process.env.PUBLIC_API_ORIGIN;
    } else {
      process.env.PUBLIC_API_ORIGIN = originalOrigin;
    }
    if (originalPort === undefined) {
      delete process.env.PORT;
    } else {
      process.env.PORT = originalPort;
    }
  });

  it('uses PUBLIC_API_ORIGIN and strips a trailing slash', () => {
    process.env.PUBLIC_API_ORIGIN = 'https://pdp-api.domain.com/';
    expect(publicApiOrigin()).toBe('https://pdp-api.domain.com');
    expect(absoluteTopicImageUrl('closures-1.png')).toBe(
      'https://pdp-api.domain.com/api/v1/assets/topics/closures-1.png',
    );
  });

  it('falls back to localhost and PORT', () => {
    delete process.env.PUBLIC_API_ORIGIN;
    process.env.PORT = '3000';
    expect(publicApiOrigin()).toBe('http://localhost:3000');
  });
});
