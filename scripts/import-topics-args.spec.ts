import { describe, expect, it } from 'vitest';
import { parseImportTopicsArgs } from './import-topics-args.js';

describe('parseImportTopicsArgs', () => {
  it('reads slug, optional data dir, and catalog path', () => {
    expect(
      parseImportTopicsArgs([
        '--',
        '--topic-group-slug=css',
        '--topic-data-dir=../topic-content/css',
        '../css-topics.json',
      ]),
    ).toEqual({
      topicGroupSlug: 'css',
      topicDataDir: '../topic-content/css',
      catalogPath: '../css-topics.json',
    });
  });

  it('rejects a missing slug or catalog path', () => {
    expect(() => parseImportTopicsArgs(['topics.json'])).toThrow(
      /topic-group-slug/,
    );
    expect(() =>
      parseImportTopicsArgs(['--topic-group-slug=css']),
    ).toThrow(/catalog JSON/);
  });
});
