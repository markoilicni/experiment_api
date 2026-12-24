import { describe, expect, it } from 'vitest';
import { parseExportTopicsArgs } from './export-topics-args.js';

describe('parseExportTopicsArgs', () => {
  it('reads the output JSON path', () => {
    expect(parseExportTopicsArgs(['--', '../topics-pending.json'])).toEqual({
      outputPath: '../topics-pending.json',
    });
  });

  it('rejects a missing path, extra path, or unknown flag', () => {
    expect(() => parseExportTopicsArgs([])).toThrow(/output JSON/);
    expect(() => parseExportTopicsArgs(['../a.json', '../b.json'])).toThrow(
      /output JSON/,
    );
    expect(() =>
      parseExportTopicsArgs([
        '--topic-group-slug=css',
        '../topics-pending.json',
      ]),
    ).toThrow(/Unknown flag/);
  });
});
