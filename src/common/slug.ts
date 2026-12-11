/**
 * Builds a lowercase kebab-case slug from a display name.
 * Non-alphanumeric runs become a single hyphen; edges are trimmed.
 * @param name - Display name used when the client omits slug.
 * @returns A slug candidate (may be empty if name has no letters/digits).
 */
export function slugifyName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '');
}

/**
 * Validates and normalizes a client-provided or derived slug.
 * @param slug - Raw slug from the client or from {@link slugifyName}.
 * @returns Normalized slug.
 * @throws Error with message suitable for Conflict/BadRequest mapping when empty or invalid.
 */
export function normalizeSlug(slug: string): string {
  const normalized = slug.trim().toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(normalized)) {
    throw new Error(
      'Slug must be lowercase kebab-case (letters, digits, hyphens)',
    );
  }
  return normalized;
}
