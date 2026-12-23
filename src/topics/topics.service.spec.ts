import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { TopicsService } from './topics.service.js';

const superCaller = { id: 'super-1', role: Role.SUPER };
const pdpCaller = { id: 'pdp-1', role: Role.PDP };
const managerCaller = { id: 'mgr-1', role: Role.MANAGER };

const topicGroup = {
  id: 'tg-1',
  name: 'Core',
};

const validContent = {
  summary: 'Short preview of closures.',
  markdown: '## Overview\nA closure remembers its defining scope.',
  resources: [
    {
      title: 'Doc',
      url: 'https://example.com',
      why: 'Primary reference',
    },
  ],
};

const topic = {
  id: 'topic-1',
  name: 'Closures',
  slug: 'closures',
  description: 'Lexical capture',
  level: 3,
  isPdp: false,
  content: null,
  needsContentUpdate: false,
  contentUpdateNote: null,
  topicGroupId: 'tg-1',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
};

describe('TopicsService', () => {
  const topicGroupFindUnique = vi.fn();
  const findUnique = vi.fn();
  const findFirst = vi.fn();
  const findMany = vi.fn();
  const create = vi.fn();
  const update = vi.fn();
  const deleteFn = vi.fn();
  const transaction = vi.fn();
  const linkFindFirst = vi.fn();

  const service = new TopicsService({
    topicGroup: { findUnique: topicGroupFindUnique },
    topic: {
      findUnique,
      findFirst,
      findMany,
      create,
      update,
      delete: deleteFn,
    },
    disciplineTopicGroup: { findFirst: linkFindFirst },
    $transaction: transaction,
  } as unknown as PrismaService);

  beforeEach(() => {
    topicGroupFindUnique.mockReset();
    findUnique.mockReset();
    findFirst.mockReset();
    findMany.mockReset();
    create.mockReset();
    update.mockReset();
    deleteFn.mockReset();
    transaction.mockReset();
    linkFindFirst.mockReset();
  });

  describe('create', () => {
    it('creates a topic when the name is free', async () => {
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      findFirst.mockResolvedValue(null);
      create.mockResolvedValue(topic);

      const result = await service.create(
        'tg-1',
        {
          name: 'Closures',
          description: 'Lexical capture',
          level: 3,
        },
        superCaller,
      );

      expect(create).toHaveBeenCalledWith({
        data: {
          name: 'Closures',
          slug: 'closures',
          description: 'Lexical capture',
          level: 3,
          isPdp: false,
          content: undefined,
          topicGroupId: 'tg-1',
        },
      });
      expect(result).toEqual(topic);
    });

    it('uses an explicit slug when provided', async () => {
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      findFirst.mockResolvedValue(null);
      create.mockResolvedValue({ ...topic, slug: 'js-closures' });

      await service.create(
        'tg-1',
        {
          name: 'Closures',
          slug: 'js-closures',
          level: 3,
        },
        superCaller,
      );

      expect(create).toHaveBeenCalledWith({
        data: expect.objectContaining({ slug: 'js-closures' }),
      });
    });

    it('rejects a duplicate slug', async () => {
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: 'other', slug: 'closures' });

      await expect(
        service.create('tg-1', { name: 'Closures', level: 3 }, superCaller),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('stores content JSON when provided', async () => {
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      findFirst.mockResolvedValue(null);
      const content = validContent;
      create.mockResolvedValue({ ...topic, content });

      await service.create(
        'tg-1',
        { name: 'Closures', level: 3, content },
        superCaller,
      );

      expect(create).toHaveBeenCalledWith({
        data: {
          name: 'Closures',
          slug: 'closures',
          description: undefined,
          level: 3,
          isPdp: false,
          content,
          topicGroupId: 'tg-1',
        },
      });
    });

    it('allows PDP create in an assigned discipline', async () => {
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      linkFindFirst.mockResolvedValue({ id: 'link-1' });
      findFirst.mockResolvedValue(null);
      create.mockResolvedValue(topic);

      await service.create('tg-1', { name: 'Closures', level: 3 }, pdpCaller);

      expect(linkFindFirst).toHaveBeenCalled();
      expect(create).toHaveBeenCalled();
    });

    it('forbids PDP create outside assigned disciplines', async () => {
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      linkFindFirst.mockResolvedValue(null);

      await expect(
        service.create('tg-1', { name: 'Closures', level: 3 }, pdpCaller),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(create).not.toHaveBeenCalled();
    });

    it('throws ConflictException when the name already exists', async () => {
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      findFirst.mockResolvedValue(topic);

      await expect(
        service.create('tg-1', { name: 'Closures', level: 3 }, superCaller),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('throws NotFoundException when the topic group is missing', async () => {
      topicGroupFindUnique.mockResolvedValue(null);

      await expect(
        service.create('missing', { name: 'Closures', level: 3 }, superCaller),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    describe('content integrity', () => {
      let dir: string;
      let cwdSpy: ReturnType<typeof vi.spyOn>;

      beforeEach(async () => {
        dir = await mkdtemp(join(tmpdir(), 'topic-content-'));
        cwdSpy = vi.spyOn(process, 'cwd').mockReturnValue(dir);
        await mkdir(join(dir, 'assets', 'topics'), { recursive: true });
        topicGroupFindUnique.mockResolvedValue(topicGroup);
        findFirst.mockResolvedValue(null);
        create.mockResolvedValue(topic);
      });

      afterEach(async () => {
        cwdSpy.mockRestore();
        await rm(dir, { recursive: true, force: true });
      });

      it('stores content that references an uploaded topic image', async () => {
        await writeFile(
          join(dir, 'assets', 'topics', 'closures-1.png'),
          Buffer.from([0x89, 0x50, 0x4e, 0x47]),
        );
        const content = {
          ...validContent,
          markdown:
            '## Overview\nSee ![diagram](/api/v1/assets/topics/closures-1.png).',
          images: [{ name: 'closures-1.png', alt: 'diagram' }],
        };
        const stored = {
          ...content,
          markdown: '## Overview\nSee ![diagram](closures-1.png).',
        };
        create.mockResolvedValue({ ...topic, content: stored });

        const result = await service.create(
          'tg-1',
          { name: 'Closures', level: 3, content },
          superCaller,
        );

        expect(create).toHaveBeenCalledWith({
          data: expect.objectContaining({ content: stored }),
        });
        expect(result.content).toEqual({
          ...stored,
          markdown:
            '## Overview\nSee ![diagram](http://localhost:3000/api/v1/assets/topics/closures-1.png).',
        });
      });

      it('rejects a foreign images[].name', async () => {
        await writeFile(
          join(dir, 'assets', 'topics', 'promises-1.png'),
          Buffer.from([0x89, 0x50, 0x4e, 0x47]),
        );

        await expect(
          service.create(
            'tg-1',
            {
              name: 'Closures',
              level: 3,
              content: {
                ...validContent,
                images: [{ name: 'promises-1.png' }],
              },
            },
            superCaller,
          ),
        ).rejects.toBeInstanceOf(BadRequestException);
        expect(create).not.toHaveBeenCalled();
      });

      it('rejects an image name whose file is missing', async () => {
        await expect(
          service.create(
            'tg-1',
            {
              name: 'Closures',
              level: 3,
              content: {
                ...validContent,
                images: [{ name: 'closures-1.png' }],
              },
            },
            superCaller,
          ),
        ).rejects.toBeInstanceOf(BadRequestException);
        expect(create).not.toHaveBeenCalled();
      });

      it('rejects a markdown image that is not a stored topic image name', async () => {
        await expect(
          service.create(
            'tg-1',
            {
              name: 'Closures',
              level: 3,
              content: {
                ...validContent,
                markdown: '## Overview\n![x](https://evil.example/x.png)',
              },
            },
            superCaller,
          ),
        ).rejects.toBeInstanceOf(BadRequestException);
        expect(create).not.toHaveBeenCalled();
      });

      it('rejects a javascript: resource URL', async () => {
        await expect(
          service.create(
            'tg-1',
            {
              name: 'Closures',
              level: 3,
              content: {
                ...validContent,
                resources: [{ title: 'Bad', url: 'javascript:alert(1)' }],
              },
            },
            superCaller,
          ),
        ).rejects.toBeInstanceOf(BadRequestException);
        expect(create).not.toHaveBeenCalled();
      });
    });
  });

  describe('createBatch', () => {
    it('creates all topics in a transaction', async () => {
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      findFirst.mockResolvedValue(null);
      const created = [topic, { ...topic, id: 'topic-2', name: 'Promises' }];
      transaction.mockResolvedValue(created);

      const result = await service.createBatch(
        'tg-1',
        [
          { name: 'Closures', level: 2 },
          { name: 'Promises', level: 3, isPdp: true },
        ],
        superCaller,
      );

      expect(transaction).toHaveBeenCalled();
      expect(result).toEqual(created);
    });

    it('rejects duplicate names inside the batch', async () => {
      topicGroupFindUnique.mockResolvedValue(topicGroup);

      await expect(
        service.createBatch(
          'tg-1',
          [
            { name: 'Closures', level: 2 },
            { name: 'Closures', level: 2 },
          ],
          superCaller,
        ),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(transaction).not.toHaveBeenCalled();
    });

    it('rejects when a name already exists in the group', async () => {
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      findFirst.mockResolvedValue(topic);

      await expect(
        service.createBatch(
          'tg-1',
          [{ name: 'Closures', level: 1 }],
          superCaller,
        ),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(transaction).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('lists topics ordered by isPdp then createdAt', async () => {
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      findMany.mockResolvedValue([topic]);

      const result = await service.findAll('tg-1');

      expect(findMany).toHaveBeenCalledWith({
        where: { topicGroupId: 'tg-1' },
        orderBy: [{ isPdp: 'desc' }, { createdAt: 'desc' }],
      });
      expect(result).toEqual([topic]);
    });

    it('rewrites stored markdown image names to the public API origin', async () => {
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      findMany.mockResolvedValue([
        {
          ...topic,
          content: {
            ...validContent,
            markdown: '## Overview\n![d](closures-1.png)',
            images: [{ name: 'closures-1.png' }],
          },
        },
      ]);

      const [listed] = await service.findAll('tg-1');
      expect(listed.content).toEqual({
        ...validContent,
        markdown:
          '## Overview\n![d](http://localhost:3000/api/v1/assets/topics/closures-1.png)',
        images: [{ name: 'closures-1.png' }],
      });
    });
  });

  describe('findOne', () => {
    it('returns the topic when found', async () => {
      findUnique.mockResolvedValue(topic);

      await expect(service.findOne('topic-1')).resolves.toEqual(topic);
    });

    it('throws NotFoundException when missing', async () => {
      findUnique.mockResolvedValue(null);

      await expect(service.findOne('missing')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('findBySlug', () => {
    it('returns the topic when the slug matches', async () => {
      findUnique.mockResolvedValue(topic);

      await expect(service.findBySlug('closures')).resolves.toEqual(topic);
      expect(findUnique).toHaveBeenCalledWith({ where: { slug: 'closures' } });
    });

    it('throws NotFoundException when the slug is missing', async () => {
      findUnique.mockResolvedValue(null);

      await expect(service.findBySlug('missing')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('updates fields and can clear content', async () => {
      findUnique.mockResolvedValue(topic);
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      update.mockResolvedValue({ ...topic, content: null, isPdp: true });

      const result = await service.update(
        'topic-1',
        {
          isPdp: true,
          content: null,
        },
        superCaller,
      );

      expect(update).toHaveBeenCalledWith({
        where: { id: 'topic-1' },
        data: {
          name: undefined,
          description: undefined,
          level: undefined,
          isPdp: true,
          topicGroupId: undefined,
          content: Prisma.DbNull,
        },
      });
      expect(result.isPdp).toBe(true);
    });

    it('checks name uniqueness when moving topic groups', async () => {
      findUnique.mockResolvedValue(topic);
      topicGroupFindUnique
        .mockResolvedValueOnce(topicGroup)
        .mockResolvedValueOnce({
          ...topicGroup,
          id: 'tg-2',
        });
      findFirst.mockResolvedValue(null);
      update.mockResolvedValue({ ...topic, topicGroupId: 'tg-2' });

      await service.update('topic-1', { topicGroupId: 'tg-2' }, superCaller);

      expect(topicGroupFindUnique).toHaveBeenCalledWith({
        where: { id: 'tg-2' },
      });
      expect(findFirst).toHaveBeenCalled();
    });

    it('forbids PDP update outside assigned disciplines', async () => {
      findUnique.mockResolvedValue(topic);
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      linkFindFirst.mockResolvedValue(null);

      await expect(
        service.update('topic-1', { name: 'Promises' }, pdpCaller),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(update).not.toHaveBeenCalled();
    });

    it('throws ConflictException on name clash', async () => {
      findUnique.mockResolvedValue(topic);
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      findFirst.mockResolvedValue({ ...topic, id: 'topic-2' });

      await expect(
        service.update('topic-1', { name: 'Promises' }, superCaller),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('lets MANAGER set content update flags', async () => {
      findUnique.mockResolvedValue(topic);
      update.mockResolvedValue({
        ...topic,
        needsContentUpdate: true,
        contentUpdateNote: 'Refresh examples',
      });

      await service.update(
        'topic-1',
        {
          needsContentUpdate: true,
          contentUpdateNote: 'Refresh examples',
        },
        managerCaller,
      );

      expect(update).toHaveBeenCalledWith({
        where: { id: 'topic-1' },
        data: {
          needsContentUpdate: true,
          contentUpdateNote: 'Refresh examples',
        },
      });
      expect(topicGroupFindUnique).not.toHaveBeenCalled();
    });

    it('clears contentUpdateNote when needsContentUpdate is false', async () => {
      findUnique.mockResolvedValue({
        ...topic,
        needsContentUpdate: true,
        contentUpdateNote: 'Old note',
      });
      update.mockResolvedValue(topic);

      await service.update(
        'topic-1',
        { needsContentUpdate: false },
        managerCaller,
      );

      expect(update).toHaveBeenCalledWith({
        where: { id: 'topic-1' },
        data: {
          needsContentUpdate: false,
          contentUpdateNote: null,
        },
      });
    });

    it('forbids MANAGER from changing catalog fields', async () => {
      findUnique.mockResolvedValue(topic);

      await expect(
        service.update(
          'topic-1',
          { needsContentUpdate: true, name: 'Other' },
          managerCaller,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(update).not.toHaveBeenCalled();
    });

    it('rejects empty MANAGER update bodies', async () => {
      findUnique.mockResolvedValue(topic);

      await expect(
        service.update('topic-1', {}, managerCaller),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('forbids PDP from setting content update flags', async () => {
      findUnique.mockResolvedValue(topic);
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      linkFindFirst.mockResolvedValue({ id: 'link-1' });

      await expect(
        service.update('topic-1', { needsContentUpdate: true }, pdpCaller),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(update).not.toHaveBeenCalled();
    });

    it('rejects PATCH content whose markdown image is unsafe', async () => {
      findUnique.mockResolvedValue(topic);
      topicGroupFindUnique.mockResolvedValue(topicGroup);

      await expect(
        service.update(
          'topic-1',
          {
            content: {
              ...validContent,
              markdown: '## Overview\n![x](javascript:alert(1))',
            },
          },
          superCaller,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(update).not.toHaveBeenCalled();
    });

    it('lets SUPER set flags together with catalog fields', async () => {
      findUnique.mockResolvedValue(topic);
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      update.mockResolvedValue({
        ...topic,
        isPdp: true,
        needsContentUpdate: true,
        contentUpdateNote: 'Note',
      });

      await service.update(
        'topic-1',
        {
          isPdp: true,
          needsContentUpdate: true,
          contentUpdateNote: 'Note',
        },
        superCaller,
      );

      expect(update).toHaveBeenCalledWith({
        where: { id: 'topic-1' },
        data: {
          name: undefined,
          description: undefined,
          level: undefined,
          isPdp: true,
          topicGroupId: undefined,
          needsContentUpdate: true,
          contentUpdateNote: 'Note',
        },
      });
    });
  });

  describe('remove', () => {
    it('deletes the topic', async () => {
      findUnique.mockResolvedValue(topic);
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      deleteFn.mockResolvedValue(topic);

      await service.remove('topic-1', superCaller);

      expect(deleteFn).toHaveBeenCalledWith({ where: { id: 'topic-1' } });
    });

    it('forbids PDP delete outside assigned disciplines', async () => {
      findUnique.mockResolvedValue(topic);
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      linkFindFirst.mockResolvedValue(null);

      await expect(service.remove('topic-1', pdpCaller)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(deleteFn).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when missing', async () => {
      findUnique.mockResolvedValue(null);

      await expect(
        service.remove('missing', superCaller),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('uploadImage', () => {
    let dir: string;
    let cwdSpy: ReturnType<typeof vi.spyOn>;

    beforeEach(async () => {
      dir = await mkdtemp(join(tmpdir(), 'topic-img-svc-'));
      cwdSpy = vi.spyOn(process, 'cwd').mockReturnValue(dir);
    });

    afterEach(async () => {
      cwdSpy.mockRestore();
      await rm(dir, { recursive: true, force: true });
    });

    it('stores a file for SUPER without mutating content', async () => {
      findUnique.mockResolvedValue(topic);
      const png = {
        buffer: Buffer.from([
          0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
        ]),
      } as Express.Multer.File;

      const result = await service.uploadImage('topic-1', png, superCaller);

      expect(result.name).toMatch(/^closures-\d+\.png$/);
      expect(result.url).toBe(`/api/v1/assets/topics/${result.name}`);
      expect(update).not.toHaveBeenCalled();
    });

    it('rejects an SVG whose script sits after the first 512 bytes', async () => {
      findUnique.mockResolvedValue(topic);
      const pad = '<!--' + 'x'.repeat(520) + '-->';
      const svg = {
        buffer: Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg">${pad}<script>alert(1)</script></svg>`,
        ),
      } as Express.Multer.File;

      await expect(
        service.uploadImage('topic-1', svg, superCaller),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('stores a clean SVG and returns hardening headers', async () => {
      findUnique.mockResolvedValue(topic);
      const svg = {
        buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
      } as Express.Multer.File;

      const saved = await service.uploadImage('topic-1', svg, superCaller);
      expect(saved.name).toMatch(/^closures-\d+\.svg$/);
      const served = await service.getImage(saved.name);
      expect(served.notModified).toBe(false);
      expect(served.headers).toEqual({
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy':
          "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      });
    });

    it('forbids PDP upload outside assigned disciplines', async () => {
      findUnique.mockResolvedValue(topic);
      linkFindFirst.mockResolvedValue(null);
      const png = {
        buffer: Buffer.from([
          0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
        ]),
      } as Express.Multer.File;

      await expect(
        service.uploadImage('topic-1', png, pdpCaller),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('returns notModified when If-None-Match matches', async () => {
      findUnique.mockResolvedValue(topic);
      const png = {
        buffer: Buffer.from([
          0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
        ]),
      } as Express.Multer.File;
      const saved = await service.uploadImage('topic-1', png, superCaller);
      const first = await service.getImage(saved.name);
      expect(first.notModified).toBe(false);
      if (!first.notModified) {
        expect(first.headers['X-Content-Type-Options']).toBe('nosniff');
      }
      const second = await service.getImage(saved.name, first.etag);
      expect(second).toEqual({
        notModified: true,
        etag: first.etag,
        headers: { 'X-Content-Type-Options': 'nosniff' },
      });
    });
  });
});
