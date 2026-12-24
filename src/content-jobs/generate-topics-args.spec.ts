import { describe, expect, it } from 'vitest';
import { parseGenerateTopicsArgs } from './generate-topics-args.js';

describe('parseGenerateTopicsArgs', () => {
  it('reads paths and defaults limit and model', () => {
    expect(
      parseGenerateTopicsArgs([
        '--',
        '../topics-pending.json',
        '../topics-filled',
      ]),
    ).toEqual({
      pendingPath: '../topics-pending.json',
      outDir: '../topics-filled',
      limit: 10,
      model: 'auto',
    });
  });

  it('reads --limit and --model', () => {
    expect(
      parseGenerateTopicsArgs([
        '--limit=5',
        '--model',
        'composer-2.5',
        '../pending.json',
        '../out',
      ]),
    ).toEqual({
      pendingPath: '../pending.json',
      outDir: '../out',
      limit: 5,
      model: 'composer-2.5',
    });
  });

  it('rejects a missing path, bad limit, or unknown flag', () => {
    expect(() => parseGenerateTopicsArgs(['../pending.json'])).toThrow(
      /pending JSON path/,
    );
    expect(() =>
      parseGenerateTopicsArgs(['--limit=21', '../pending.json', '../out']),
    ).toThrow(/--limit/);
    expect(() =>
      parseGenerateTopicsArgs([
        '--topic-group-slug=css',
        '../pending.json',
        '../out',
      ]),
    ).toThrow(/Unknown flag/);
  });
});
