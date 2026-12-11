import { BadRequestException } from '@nestjs/common';
import { createReadStream, existsSync } from 'node:fs';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

export type AvatarKind = 'jpg' | 'png';

const JPEG_SIGNATURE = Buffer.from([0xff, 0xd8, 0xff]);
const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

/** Upload root under the process cwd (lazy so tests can mock cwd). */
export function avatarUploadDir(): string {
  return join(process.cwd(), 'uploads', 'avatars');
}

/**
 * Detects JPEG or PNG from file magic bytes (not the client extension).
 * @param buffer - Uploaded file bytes.
 * @returns Detected kind.
 * @throws BadRequestException when the signature is not JPEG or PNG.
 */
export function detectAvatarKind(buffer: Buffer): AvatarKind {
  if (buffer.length >= 3 && buffer.subarray(0, 3).equals(JPEG_SIGNATURE)) {
    return 'jpg';
  }
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    return 'png';
  }
  throw new BadRequestException('Avatar must be a JPEG or PNG image');
}

/**
 * Ensures the avatar upload directory exists.
 */
export async function ensureAvatarUploadDir(): Promise<void> {
  await mkdir(avatarUploadDir(), { recursive: true });
}

function avatarPath(userId: string, kind: AvatarKind): string {
  return join(avatarUploadDir(), `${userId}.${kind}`);
}

/**
 * Writes a validated avatar file for a user, replacing any previous extension.
 * @param userId - Owner id used as the filename stem.
 * @param buffer - Raw upload bytes (already size-checked by the caller when via HTTP).
 * @returns Detected image kind.
 */
export async function saveAvatarFile(
  userId: string,
  buffer: Buffer,
): Promise<AvatarKind> {
  if (buffer.length > AVATAR_MAX_BYTES) {
    throw new BadRequestException('Avatar must be at most 2 MB');
  }
  const kind = detectAvatarKind(buffer);
  await ensureAvatarUploadDir();
  const other: AvatarKind = kind === 'jpg' ? 'png' : 'jpg';
  const otherPath = avatarPath(userId, other);
  if (existsSync(otherPath)) {
    await unlink(otherPath);
  }
  await writeFile(avatarPath(userId, kind), buffer);
  return kind;
}

/**
 * Removes both jpg and png avatar files for a user when present.
 * @param userId - Owner id used as the filename stem.
 */
export async function deleteAvatarFiles(userId: string): Promise<void> {
  for (const kind of ['jpg', 'png'] as const) {
    const path = avatarPath(userId, kind);
    if (existsSync(path)) {
      await unlink(path);
    }
  }
}

/**
 * Resolves the on-disk avatar path for a user, if a file exists.
 * @param userId - Owner id used as the filename stem.
 * @returns Absolute path and content type, or null when missing.
 */
export function findAvatarFile(
  userId: string,
): { path: string; contentType: string } | null {
  for (const kind of ['jpg', 'png'] as const) {
    const path = avatarPath(userId, kind);
    if (existsSync(path)) {
      return {
        path,
        contentType: kind === 'jpg' ? 'image/jpeg' : 'image/png',
      };
    }
  }
  return null;
}

/**
 * Opens a readable stream for an existing avatar file.
 * @param absolutePath - Path returned by {@link findAvatarFile}.
 */
export function openAvatarStream(absolutePath: string): Readable {
  return createReadStream(absolutePath);
}

/**
 * Public URL clients store in `avatarUrl` and use in `<img src>`.
 * @param userId - User id segment in the path.
 */
export function publicAvatarUrl(userId: string): string {
  return `/api/v1/users/${userId}/avatar`;
}
