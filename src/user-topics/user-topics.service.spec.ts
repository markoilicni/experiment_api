import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { UserTopicsService } from './user-topics.service.js';

const topic = {
  id: 'topic-1',
  name: 'Algebra',
  description: null,
  level: 2,
  isPdp: false,
  content: null,
  needsContentUpdate: false,
  contentUpdateNote: null,
  topicGroupId: 'tg-1',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  topicGroup: {
    id: 'tg-1',
    name: 'Core',
    description: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  },
};

const skill = {
  id: 'ut-1',
  userId: 'user-1',
  topicId: 'topic-1',
  checked: true,
  createdAt: new Date('2026-01-02T00:00:00.000Z'),
  updatedAt: new Date('2026-01-02T00:00:00.000Z'),
  topic,
};

const assignment = {
  id: 'ud-1',
  userId: 'user-1',
  disciplineId: 'disc-1',
  isMain: true,
  locked: false,
};

describe('UserTopicsService', () => {
  const userFindUnique = vi.fn();
  const topicFindUnique = vi.fn();
  const assignmentFindMany = vi.fn();
  const findMany = vi.fn();
  const upsert = vi.fn();
  const deleteMany = vi.fn();
  const linkFindMany = vi.fn();
  const exclusionFindMany = vi.fn();

  const service = new UserTopicsService({
    user: { findUnique: userFindUnique },
    topic: { findUnique: topicFindUnique },
    userDiscipline: { findMany: assignmentFindMany },
    userTopic: {
      findMany,
      upsert,
      deleteMany,
    },
    disciplineTopicGroup: { findMany: linkFindMany },
    topicDisciplineExclusion: { findMany: exclusionFindMany },
  } as unknown as PrismaService);

  beforeEach(() => {
    userFindUnique.mockReset();
    topicFindUnique.mockReset();
    assignmentFindMany.mockReset();
    findMany.mockReset();
    upsert.mockReset();
    deleteMany.mockReset();
    linkFindMany.mockReset();
    exclusionFindMany.mockReset();
  });

  function mockTopicEffectiveInDisc1() {
    linkFindMany.mockResolvedValue([
      { disciplineId: 'disc-1', topicGroupId: 'tg-1', maxLevel: null },
    ]);
    exclusionFindMany.mockResolvedValue([]);
  }

  describe('findAll', () => {
    it('lists checked skills for SUPER', async () => {
      userFindUnique.mockResolvedValue({ id: 'user-1' });
      findMany.mockResolvedValue([skill]);

      const result = await service.findAll(
        'user-1',
        {},
        { id: 'super-1', role: Role.SUPER },
      );

      expect(findMany).toHaveBeenCalledWith({
        where: { userId: 'user-1', checked: true },
        include: {
          topic: { include: { topicGroup: true } },
        },
        orderBy: { createdAt: 'asc' },
      });
      expect(result).toEqual([skill]);
    });

    it('filters by disciplineId via curriculum rules', async () => {
      userFindUnique.mockResolvedValue({ id: 'user-1' });
      findMany.mockResolvedValue([skill]);
      mockTopicEffectiveInDisc1();

      const result = await service.findAll(
        'user-1',
        { disciplineId: 'disc-1' },
        { id: 'user-1', role: Role.USER },
      );

      expect(result).toEqual([skill]);
      expect(linkFindMany).toHaveBeenCalled();
    });

    it('forbids PDP from reading another user', async () => {
      userFindUnique.mockResolvedValue({ id: 'user-1' });

      await expect(
        service.findAll('user-1', {}, { id: 'pdp-1', role: Role.PDP }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('throws NotFoundException when user is missing', async () => {
      userFindUnique.mockResolvedValue(null);

      await expect(
        service.findAll('missing', {}, { id: 'super-1', role: Role.SUPER }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('set', () => {
    it('checks a skill for the subject when unlocked', async () => {
      userFindUnique.mockResolvedValue({ id: 'user-1' });
      topicFindUnique.mockResolvedValue(topic);
      assignmentFindMany.mockResolvedValue([assignment]);
      mockTopicEffectiveInDisc1();
      upsert.mockResolvedValue(skill);

      const result = await service.set(
        'user-1',
        'topic-1',
        { checked: true },
        { id: 'user-1', role: Role.USER },
      );

      expect(upsert).toHaveBeenCalled();
      expect(result).toEqual(skill);
    });

    it('unchecks a skill by deleting the row', async () => {
      userFindUnique.mockResolvedValue({ id: 'user-1' });
      topicFindUnique.mockResolvedValue(topic);
      assignmentFindMany.mockResolvedValue([assignment]);
      mockTopicEffectiveInDisc1();
      deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.set(
        'user-1',
        'topic-1',
        { checked: false },
        { id: 'user-1', role: Role.USER },
      );

      expect(deleteMany).toHaveBeenCalledWith({
        where: { userId: 'user-1', topicId: 'topic-1' },
      });
      expect(result).toEqual({
        userId: 'user-1',
        topicId: 'topic-1',
        checked: false,
      });
    });

    it('lets SUPER check while locked', async () => {
      userFindUnique.mockResolvedValue({ id: 'user-1' });
      topicFindUnique.mockResolvedValue(topic);
      assignmentFindMany.mockResolvedValue([{ ...assignment, locked: true }]);
      mockTopicEffectiveInDisc1();
      upsert.mockResolvedValue(skill);

      await service.set(
        'user-1',
        'topic-1',
        { checked: true },
        { id: 'super-1', role: Role.SUPER },
      );

      expect(upsert).toHaveBeenCalled();
    });

    it('forbids the subject when locked', async () => {
      userFindUnique.mockResolvedValue({ id: 'user-1' });
      topicFindUnique.mockResolvedValue(topic);
      assignmentFindMany.mockResolvedValue([{ ...assignment, locked: true }]);
      mockTopicEffectiveInDisc1();

      await expect(
        service.set(
          'user-1',
          'topic-1',
          { checked: true },
          { id: 'user-1', role: Role.USER },
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('throws ConflictException when topic is not effective in assigned disciplines', async () => {
      userFindUnique.mockResolvedValue({ id: 'user-1' });
      topicFindUnique.mockResolvedValue(topic);
      assignmentFindMany.mockResolvedValue([assignment]);
      linkFindMany.mockResolvedValue([]);
      exclusionFindMany.mockResolvedValue([]);

      await expect(
        service.set(
          'user-1',
          'topic-1',
          { checked: true },
          { id: 'super-1', role: Role.SUPER },
        ),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('throws NotFoundException when topic is missing', async () => {
      userFindUnique.mockResolvedValue({ id: 'user-1' });
      topicFindUnique.mockResolvedValue(null);

      await expect(
        service.set(
          'user-1',
          'missing',
          { checked: true },
          { id: 'super-1', role: Role.SUPER },
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
