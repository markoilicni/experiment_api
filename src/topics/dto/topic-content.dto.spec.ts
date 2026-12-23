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

  it('rejects oversized markdown', async () => {
    const errors = await validateContent({
      ...valid,
      markdown: 'x'.repeat(100_001),
    });
    expect(errors.some((error) => error.property === 'markdown')).toBe(true);
  });

  it('rejects a javascript: resource URL', async () => {
    const errors = await validateContent({
      ...valid,
      resources: [{ title: 'Bad', url: 'javascript:alert(1)' }],
    });
    expect(errors.some((error) => error.property === 'resources')).toBe(true);
  });

  it('rejects raw HTML in markdown', async () => {
    const errors = await validateContent({
      ...valid,
      markdown: '## Overview\n<script>alert(1)</script>',
    });
    expect(errors.some((error) => error.property === 'markdown')).toBe(true);
  });

  it('rejects http resource URLs', async () => {
    const errors = await validateContent({
      ...valid,
      resources: [{ title: 'Doc', url: 'http://example.com' }],
    });
    expect(errors.some((error) => error.property === 'resources')).toBe(true);
  });

  it('rejects an unsafe image name', async () => {
    const errors = await validateContent({
      ...valid,
      images: [{ name: '../closures-1.png' }],
    });
    expect(errors.some((error) => error.property === 'images')).toBe(true);
  });
});
