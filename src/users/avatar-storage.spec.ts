import { BadRequestException } from '@nestjs/common';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AVATAR_MAX_BYTES,
  detectAvatarKind,
  deleteAvatarFiles,
  findAvatarFile,
  publicAvatarUrl,
  saveAvatarFile,
} from './avatar-storage.js';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00,
]);

describe('detectAvatarKind', () => {
  it('accepts JPEG and PNG signatures', () => {
    expect(detectAvatarKind(JPEG)).toBe('jpg');
    expect(detectAvatarKind(PNG)).toBe('png');
  });

  it('rejects non-image bytes', () => {
    expect(() => detectAvatarKind(Buffer.from('not-an-image'))).toThrow(
      BadRequestException,
    );
  });
});

describe('publicAvatarUrl', () => {
  it('builds the public avatar URL', () => {
    expect(publicAvatarUrl('user-1')).toBe('/api/v1/users/user-1/avatar');
  });
});

describe('saveAvatarFile / findAvatarFile / deleteAvatarFiles', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'avatar-cwd-'));
    vi.spyOn(process, 'cwd').mockReturnValue(dir);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await rm(dir, { recursive: true, force: true });
  });

  it('saves a jpeg and replaces a previous png', async () => {
    await saveAvatarFile('u1', PNG);
    expect(findAvatarFile('u1')?.contentType).toBe('image/png');

    await saveAvatarFile('u1', JPEG);
    const found = findAvatarFile('u1');
    expect(found?.contentType).toBe('image/jpeg');
    const bytes = await readFile(join(dir, 'uploads', 'avatars', 'u1.jpg'));
    expect(bytes.subarray(0, 3)).toEqual(JPEG.subarray(0, 3));
    expect(found?.path.endsWith('u1.jpg')).toBe(true);
  });

  it('deletes avatar files for a user', async () => {
    await saveAvatarFile('u2', JPEG);
    expect(findAvatarFile('u2')).not.toBeNull();
    await deleteAvatarFiles('u2');
    expect(findAvatarFile('u2')).toBeNull();
  });

  it('rejects oversized uploads', async () => {
    const oversized = Buffer.alloc(AVATAR_MAX_BYTES + 1);
    oversized[0] = 0xff;
    oversized[1] = 0xd8;
    oversized[2] = 0xff;
    await expect(saveAvatarFile('u3', oversized)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
