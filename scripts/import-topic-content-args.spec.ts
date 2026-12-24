import { describe, expect, it } from 'vitest';
import { parseImportTopicContentArgs } from './import-topic-content-args.js';

describe('parseImportTopicContentArgs', () => {
  it('reads the filled content directory', () => {
    expect(parseImportTopicContentArgs(['--', '../topics-filled'])).toEqual({
      filledDir: '../topics-filled',
    });
  });

  it('rejects a missing directory or unknown flag', () => {
    expect(() => parseImportTopicContentArgs([])).toThrow(/filled content/);
    expect(() =>
      parseImportTopicContentArgs(['--limit=10', '../topics-filled']),
    ).toThrow(/Unknown flag/);
  });
});
