import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { TopicGroupsService } from './topic-groups.service.js';

const superCaller = { id: 'super-1', role: Role.SUPER };
const pdpCaller = { id: 'pdp-1', role: Role.PDP };

const topicGroup = {
  id: 'tg-1',
  name: 'JavaScript',
  slug: 'javascript',
  description: null,
  createdAt: new Date('2026-01-02T00:00:00.000Z'),
  updatedAt: new Date('2026-01-02T00:00:00.000Z'),
};

describe('TopicGroupsService', () => {
  const topicGroupFindUnique = vi.fn();
  const topicGroupFindFirst = vi.fn();
  const topicGroupFindMany = vi.fn();
  const topicGroupCreate = vi.fn();
  const topicGroupUpdate = vi.fn();
  const topicGroupDelete = vi.fn();
  const topicCount = vi.fn();
  const linkCount = vi.fn();
  const linkFindFirst = vi.fn();

  const service = new TopicGroupsService({
    topicGroup: {
      findUnique: topicGroupFindUnique,
      findFirst: topicGroupFindFirst,
      findMany: topicGroupFindMany,
      create: topicGroupCreate,
      update: topicGroupUpdate,
      delete: topicGroupDelete,
    },
    topic: {
      count: topicCount,
    },
    disciplineTopicGroup: {
      count: linkCount,
      findFirst: linkFindFirst,
    },
  } as unknown as PrismaService);

  beforeEach(() => {
    topicGroupFindUnique.mockReset();
    topicGroupFindFirst.mockReset();
    topicGroupFindMany.mockReset();
    topicGroupCreate.mockReset();
    topicGroupUpdate.mockReset();
    topicGroupDelete.mockReset();
    topicCount.mockReset();
    linkCount.mockReset();
    linkFindFirst.mockReset();
  });

  describe('create', () => {
    it('creates a shared topic group for SUPER with a default slug', async () => {
      topicGroupFindFirst.mockResolvedValue(null);
      topicGroupCreate.mockResolvedValue(topicGroup);

      const result = await service.create({ name: 'JavaScript' }, superCaller);

      expect(topicGroupCreate).toHaveBeenCalledWith({
        data: {
          name: 'JavaScript',
          slug: 'javascript',
          description: undefined,
        },
      });
      expect(result).toEqual(topicGroup);
    });

    it('uses an explicit slug when provided', async () => {
      topicGroupFindFirst.mockResolvedValue(null);
      topicGroupCreate.mockResolvedValue({ ...topicGroup, slug: 'js-core' });

      await service.create(
        { name: 'JavaScript', slug: 'js-core' },
        superCaller,
      );

      expect(topicGroupCreate).toHaveBeenCalledWith({
        data: expect.objectContaining({ slug: 'js-core' }),
      });
    });

    it('rejects an invalid slug shape', async () => {
      await expect(
        service.create(
          { name: 'JavaScript', slug: 'Bad Slug' },
          superCaller,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(topicGroupCreate).not.toHaveBeenCalled();
    });

    it('rejects a duplicate slug', async () => {
      topicGroupFindFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: 'other', slug: 'javascript' });

      await expect(
        service.create({ name: 'JavaScript' }, superCaller),
      ).rejects.toThrow(ConflictException);
      expect(topicGroupCreate).not.toHaveBeenCalled();
    });

    it('forbids PDP from creating shared topic groups', async () => {
      await expect(
        service.create({ name: 'JavaScript' }, pdpCaller),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(topicGroupCreate).not.toHaveBeenCalled();
    });

    it('throws ConflictException when the name already exists', async () => {
      topicGroupFindFirst.mockResolvedValue(topicGroup);

      await expect(
        service.create({ name: 'JavaScript' }, superCaller),
      ).rejects.toThrow(ConflictException);
      expect(topicGroupCreate).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('returns all shared topic groups', async () => {
      topicGroupFindMany.mockResolvedValue([topicGroup]);

      const result = await service.findAll();

      expect(topicGroupFindMany).toHaveBeenCalledWith({
        orderBy: { createdAt: 'desc' },
      });
      expect(result).toEqual([topicGroup]);
    });
  });

  describe('findOne', () => {
    it('returns the topic group when found', async () => {
      topicGroupFindUnique.mockResolvedValue(topicGroup);

      await expect(service.findOne('tg-1')).resolves.toEqual(topicGroup);
    });

    it('throws NotFoundException when not found', async () => {
      topicGroupFindUnique.mockResolvedValue(null);

      await expect(service.findOne('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findBySlug', () => {
    it('returns the topic group when the slug matches', async () => {
      topicGroupFindUnique.mockResolvedValue(topicGroup);

      await expect(service.findBySlug('javascript')).resolves.toEqual(
        topicGroup,
      );
      expect(topicGroupFindUnique).toHaveBeenCalledWith({
        where: { slug: 'javascript' },
      });
    });

    it('throws NotFoundException when the slug is missing', async () => {
      topicGroupFindUnique.mockResolvedValue(null);

      await expect(service.findBySlug('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('renames a topic group when the new name is free', async () => {
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      topicGroupFindFirst.mockResolvedValue(null);
      topicGroupUpdate.mockResolvedValue({ ...topicGroup, name: 'TypeScript' });

      const result = await service.update(
        'tg-1',
        { name: 'TypeScript' },
        superCaller,
      );

      expect(topicGroupUpdate).toHaveBeenCalledWith({
        where: { id: 'tg-1' },
        data: { name: 'TypeScript', description: undefined },
      });
      expect(result.name).toBe('TypeScript');
    });

    it('updates slug when provided and free', async () => {
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      topicGroupFindFirst.mockResolvedValue(null);
      topicGroupUpdate.mockResolvedValue({ ...topicGroup, slug: 'js' });

      await service.update('tg-1', { slug: 'js' }, superCaller);

      expect(topicGroupUpdate).toHaveBeenCalledWith({
        where: { id: 'tg-1' },
        data: { name: undefined, slug: 'js', description: undefined },
      });
    });

    it('rejects a conflicting slug on update', async () => {
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      topicGroupFindFirst.mockResolvedValue({ id: 'other', slug: 'taken' });

      await expect(
        service.update('tg-1', { slug: 'taken' }, superCaller),
      ).rejects.toThrow(ConflictException);
      expect(topicGroupUpdate).not.toHaveBeenCalled();
    });

    it('allows PDP update when the group is linked to their discipline', async () => {
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      linkFindFirst.mockResolvedValue({ id: 'link-1' });
      topicGroupFindFirst.mockResolvedValue(null);
      topicGroupUpdate.mockResolvedValue({ ...topicGroup, name: 'TypeScript' });

      await service.update('tg-1', { name: 'TypeScript' }, pdpCaller);

      expect(linkFindFirst).toHaveBeenCalled();
      expect(topicGroupUpdate).toHaveBeenCalled();
    });

    it('forbids PDP update when the group is not linked to their disciplines', async () => {
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      linkFindFirst.mockResolvedValue(null);

      await expect(
        service.update('tg-1', { name: 'TypeScript' }, pdpCaller),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(topicGroupUpdate).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('deletes a topic group when it has no topics or links', async () => {
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      topicCount.mockResolvedValue(0);
      linkCount.mockResolvedValue(0);
      topicGroupDelete.mockResolvedValue(topicGroup);

      await service.remove('tg-1', superCaller);

      expect(topicGroupDelete).toHaveBeenCalledWith({ where: { id: 'tg-1' } });
    });

    it('throws ConflictException when topics still belong to it', async () => {
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      topicCount.mockResolvedValue(1);

      await expect(service.remove('tg-1', superCaller)).rejects.toThrow(
        ConflictException,
      );
      expect(topicGroupDelete).not.toHaveBeenCalled();
    });

    it('throws ConflictException when linked to disciplines', async () => {
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      topicCount.mockResolvedValue(0);
      linkCount.mockResolvedValue(1);

      await expect(service.remove('tg-1', superCaller)).rejects.toThrow(
        ConflictException,
      );
      expect(topicGroupDelete).not.toHaveBeenCalled();
    });
  });
});
