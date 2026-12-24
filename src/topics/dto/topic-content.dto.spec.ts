import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { TopicContentDto } from './topic-content.dto.js';

const valid = {
  summary: 'Short preview of closures.',
  markdown: '## Overview\nA closure remembers its defining scope.',
  resources: [
    {
      title: 'MDN Closures',
      url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Closures',
    },
  ],
};

async function validateContent(payload: Record<string, unknown>) {
  const dto = plainToInstance(TopicContentDto, payload);
  return validate(dto);
}

describe('TopicContentDto', () => {
  it('accepts the documented content shape', async () => {
    const errors = await validateContent(valid);
    expect(errors).toHaveLength(0);
  });

  it('accepts HTML inside a closed Markdown fence', async () => {
    const errors = await validateContent({
      ...valid,
      markdown: '## Overview\n```html\n<button>Save</button>\n```',
    });
    expect(errors).toHaveLength(0);
  });

  it.each([
    ['oversized markdown', { markdown: 'x'.repeat(100_001) }, 'markdown'],
    [
      'a javascript: resource URL',
      { resources: [{ title: 'Bad', url: 'javascript:alert(1)' }] },
      'resources',
    ],
    [
      'raw HTML in markdown',
      { markdown: '## Overview\n<script>alert(1)</script>' },
      'markdown',
    ],
    [
      'http resource URLs',
      { resources: [{ title: 'Doc', url: 'http://example.com' }] },
      'resources',
    ],
    [
      'an unsafe image name',
      { images: [{ name: '../closures-1.png' }] },
      'images',
    ],
  ])('rejects %s', async (_label, patch, property) => {
    const errors = await validateContent({ ...valid, ...patch });
    expect(errors.some((error) => error.property === property)).toBe(true);
  });
});
