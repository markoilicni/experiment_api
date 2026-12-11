import { describe, expect, it } from 'vitest';
import { normalizeSlug, slugifyName } from './slug.js';

describe('slugifyName', () => {
  it('kebab-cases a display name', () => {
    expect(slugifyName('React Hooks')).toBe('react-hooks');
  });

  it('collapses punctuation and trims edges', () => {
    expect(slugifyName('  Closures!!! ')).toBe('closures');
  });
});

describe('normalizeSlug', () => {
  it('lowercases a valid slug', () => {
    expect(normalizeSlug('React-Hooks')).toBe('react-hooks');
  });

  it('rejects empty or invalid shapes', () => {
    expect(() => normalizeSlug('')).toThrow(/kebab-case/);
    expect(() => normalizeSlug('-bad-')).toThrow(/kebab-case/);
    expect(() => normalizeSlug('has space')).toThrow(/kebab-case/);
  });
});
