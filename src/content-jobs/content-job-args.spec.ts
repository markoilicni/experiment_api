import { describe, expect, it } from 'vitest';
import { parseContentJobArgs } from './content-job-args.js';

describe('parseContentJobArgs', () => {
  it('uses default work dir, limit, and model', () => {
    expect(parseContentJobArgs(['--'])).toEqual({
      workDir: 'work/content-job',
      limit: 10,
      model: 'auto',
    });
  });

  it('reads work dir, limit, and model', () => {
    expect(
      parseContentJobArgs([
        '--work-dir=../work/content-job',
        '--limit=5',
        '--model',
        'auto',
      ]),
    ).toEqual({
      workDir: '../work/content-job',
      limit: 5,
      model: 'auto',
    });
  });

  it('rejects a bad limit or unknown flag', () => {
    expect(() => parseContentJobArgs(['--limit=0'])).toThrow(/--limit/);
    expect(() => parseContentJobArgs(['--foo'])).toThrow(/Unknown flag/);
  });
});
