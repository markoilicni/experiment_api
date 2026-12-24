import { describe, expect, it } from 'vitest';
import { parseTopicContentPayload } from './topic-content-parse.js';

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

describe('parseTopicContentPayload', () => {
  it('accepts the documented content shape', () => {
    expect(parseTopicContentPayload(valid)).toEqual(valid);
  });

  it('rejects missing markdown and unknown keys', () => {
    expect(() =>
      parseTopicContentPayload({ summary: 'x', resources: [] }),
    ).toThrow(/markdown is required/);
    expect(() =>
      parseTopicContentPayload({ ...valid, intro: 'nope' }),
    ).toThrow(/unknown keys/);
  });

  it('accepts HTML inside closed Markdown code', () => {
    expect(
      parseTopicContentPayload({
        ...valid,
        markdown: '## Overview\n```html\n<div>Box</div>\n```',
      }).markdown,
    ).toContain('<div>Box</div>');
  });

  it('rejects raw HTML outside closed Markdown code', () => {
    expect(() =>
      parseTopicContentPayload({
        ...valid,
        markdown: '## Overview\n<div>Box</div>',
      }),
    ).toThrow(/raw HTML/);
  });

  it('rejects a non-https resource URL', () => {
    expect(() =>
      parseTopicContentPayload({
        ...valid,
        resources: [{ title: 'Doc', url: 'http://example.com' }],
      }),
    ).toThrow(/https/);
  });
});
