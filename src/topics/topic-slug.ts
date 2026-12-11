import { normalizeSlug, slugifyName } from '../common/slug.js';

/**
 * Builds a lowercase kebab-case slug from a topic name.
 * @param name - Display name used when the client omits slug.
 * @returns A slug candidate (may be empty if name has no letters/digits).
 */
export function slugifyTopicName(name: string): string {
  return slugifyName(name);
}

/**
 * Validates and normalizes a client-provided or derived slug.
 * @param slug - Raw slug from the client or from {@link slugifyTopicName}.
 * @returns Normalized slug.
 * @throws Error with message suitable for Conflict/BadRequest mapping when empty or invalid.
 */
export function normalizeTopicSlug(slug: string): string {
  return normalizeSlug(slug);
}
