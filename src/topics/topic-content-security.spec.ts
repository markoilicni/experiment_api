import { BadRequestException } from '@nestjs/common';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  assertTopicContentIntegrity,
  containsRawHtml,
  isHttpsUrl,
  markdownDestination,
  normalizeMarkdownImageDestinations,
  presentMarkdownImageDestinations,
  storedTopicImageName,
} from './topic-content-security.js';

const content = {
  summary: 'Preview',
  markdown: '## Overview\nSee [MDN](https://developer.mozilla.org/).',
  resources: [{ title: 'MDN', url: 'https://developer.mozilla.org/' }],
};

describe('topic content security helpers', () => {
  it('detects raw HTML and https URLs', () => {
    expect(containsRawHtml('hello')).toBe(false);
    expect(containsRawHtml('a < b')).toBe(false);
    expect(containsRawHtml('<script>')).toBe(true);
    expect(isHttpsUrl('https://example.com')).toBe(true);
    expect(isHttpsUrl('http://example.com')).toBe(false);
    expect(isHttpsUrl('javascript:alert(1)')).toBe(false);
  });

  it('allows HTML and JavaScript inside closed Markdown code', () => {
    expect(
      containsRawHtml('## Overview\n```html\n<div>Save</div>\n```'),
    ).toBe(false);
    expect(
      containsRawHtml(
        '## Overview\n```javascript\nnode.innerHTML = "<script>alert(1)</script>";\n```',
      ),
    ).toBe(false);
    expect(containsRawHtml('Use `<div>` for a box.')).toBe(false);
    expect(containsRawHtml('~~~html\n<script>alert(1)</script>\n~~~')).toBe(
      false,
    );
  });

  it('rejects HTML outside closed Markdown code', () => {
    expect(containsRawHtml('## Overview\n<div>Save</div>')).toBe(true);
    expect(
      containsRawHtml('## Overview\n```html\n<div>Save</div>\n<p>after'),
    ).toBe(true);
    expect(containsRawHtml('Use `<div> for a box.')).toBe(true);
  });

  it('reads a markdown destination without the optional title', () => {
    expect(
      markdownDestination('/api/v1/assets/topics/closures-1.png "x"'),
    ).toBe('/api/v1/assets/topics/closures-1.png');
  });

  it('reads a stored image name from bare, relative, and absolute targets', () => {
    expect(storedTopicImageName('closures-1.png')).toBe('closures-1.png');
    expect(storedTopicImageName('/api/v1/assets/topics/closures-1.png')).toBe(
      'closures-1.png',
    );
    expect(
      storedTopicImageName(
        'http://localhost:3000/api/v1/assets/topics/closures-1.png',
      ),
    ).toBe('closures-1.png');
    expect(storedTopicImageName('https://evil.example/x.png')).toBeNull();
  });

  it('normalizes write markdown to stored names and presents absolute URLs', () => {
    const stored = normalizeMarkdownImageDestinations(
      '## Overview\n![d](/api/v1/assets/topics/closures-1.png)',
    );
    expect(stored).toBe('## Overview\n![d](closures-1.png)');
    expect(
      presentMarkdownImageDestinations(stored, 'https://pdp-api.domain.com'),
    ).toBe(
      '## Overview\n![d](https://pdp-api.domain.com/api/v1/assets/topics/closures-1.png)',
    );
  });
});

describe('assertTopicContentIntegrity', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'topic-sec-'));
    vi.spyOn(process, 'cwd').mockReturnValue(dir);
    await mkdir(join(dir, 'assets', 'topics'), { recursive: true });
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await rm(dir, { recursive: true, force: true });
  });

  it('accepts https links and owned uploaded images', async () => {
    await writeFile(join(dir, 'assets', 'topics', 'closures-1.png'), 'png');
    expect(() =>
      assertTopicContentIntegrity(
        {
          ...content,
          markdown:
            '## Overview\n![d](closures-1.png) [MDN](https://developer.mozilla.org/)',
          images: [{ name: 'closures-1.png' }],
        },
        'closures',
      ),
    ).not.toThrow();
  });

  it('rejects a missing image file', () => {
    expect(() =>
      assertTopicContentIntegrity(
        { ...content, images: [{ name: 'closures-1.png' }] },
        'closures',
      ),
    ).toThrow(BadRequestException);
  });

  it('rejects a non-https markdown link', () => {
    expect(() =>
      assertTopicContentIntegrity(
        {
          ...content,
          markdown: '## Overview\nSee [x](http://example.com).',
        },
        'closures',
      ),
    ).toThrow(BadRequestException);
  });
});
