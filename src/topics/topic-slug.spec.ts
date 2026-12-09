import { describe, expect, it } from 'vitest';
import { normalizeTopicSlug, slugifyTopicName } from './topic-slug.js';

describe('slugifyTopicName', () => {
  it('kebab-cases a display name', () => {
    expect(slugifyTopicName('React Hooks')).toBe('react-hooks');
  });

  it('collapses punctuation and trims edges', () => {
    expect(slugifyTopicName('  Closures!!! ')).toBe('closures');
  });
});

describe('normalizeTopicSlug', () => {
  it('lowercases a valid slug', () => {
    expect(normalizeTopicSlug('React-Hooks')).toBe('react-hooks');
  });

  it('rejects empty or invalid shapes', () => {
    expect(() => normalizeTopicSlug('')).toThrow(/kebab-case/);
    expect(() => normalizeTopicSlug('-bad-')).toThrow(/kebab-case/);
    expect(() => normalizeTopicSlug('has space')).toThrow(/kebab-case/);
  });
});
