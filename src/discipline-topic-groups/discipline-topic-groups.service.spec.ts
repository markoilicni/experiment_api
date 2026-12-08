import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { DisciplineTopicGroupsService } from './discipline-topic-groups.service.js';

const superCaller = { id: 'super-1', role: Role.SUPER };
const pdpCaller = { id: 'pdp-1', role: Role.PDP };

const discipline = {
  id: 'disc-1',
  name: 'Frontend',
  description: 'UI',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
};

const topicGroup = {
  id: 'tg-1',
  name: 'JavaScript',
  description: null,
  createdAt: new Date('2026-01-02T00:00:00.000Z'),
  updatedAt: new Date('2026-01-02T00:00:00.000Z'),
};

const link = {
  id: 'link-1',
  disciplineId: 'disc-1',
  topicGroupId: 'tg-1',
  maxLevel: 4,
  isPdp: true,
  createdAt: new Date('2026-01-03T00:00:00.000Z'),
  updatedAt: new Date('2026-01-03T00:00:00.000Z'),
  topicGroup,
};

describe('DisciplineTopicGroupsService', () => {
  const disciplineFindUnique = vi.fn();
  const topicGroupFindUnique = vi.fn();
  const linkFindUnique = vi.fn();
  const linkFindMany = vi.fn();
  const linkCreate = vi.fn();
  const linkUpdate = vi.fn();
  const linkDelete = vi.fn();
  const userDisciplineFindUnique = vi.fn();
  const topicFindUnique = vi.fn();
  const exclusionFindUnique = vi.fn();
  const exclusionFindMany = vi.fn();
  const exclusionCreate = vi.fn();
  const exclusionDelete = vi.fn();
  const exclusionDeleteMany = vi.fn();
  const transaction = vi.fn();

  const service = new DisciplineTopicGroupsService({
    discipline: { findUnique: disciplineFindUnique },
    topicGroup: { findUnique: topicGroupFindUnique },
    disciplineTopicGroup: {
      findUnique: linkFindUnique,
      findMany: linkFindMany,
      create: linkCreate,
      update: linkUpdate,
      delete: linkDelete,
    },
    userDiscipline: { findUnique: userDisciplineFindUnique },
    topic: { findUnique: topicFindUnique },
    topicDisciplineExclusion: {
      findUnique: exclusionFindUnique,
      findMany: exclusionFindMany,
      create: exclusionCreate,
      delete: exclusionDelete,
      deleteMany: exclusionDeleteMany,
    },
    $transaction: transaction,
  } as unknown as PrismaService);

  beforeEach(() => {
    disciplineFindUnique.mockReset();
    topicGroupFindUnique.mockReset();
    linkFindUnique.mockReset();
    linkFindMany.mockReset();
    linkCreate.mockReset();
    linkUpdate.mockReset();
    linkDelete.mockReset();
    userDisciplineFindUnique.mockReset();
    topicFindUnique.mockReset();
    exclusionFindUnique.mockReset();
    exclusionFindMany.mockReset();
    exclusionCreate.mockReset();
    exclusionDelete.mockReset();
    exclusionDeleteMany.mockReset();
    transaction.mockReset();
  });

  describe('link', () => {
    it('links a topic group with maxLevel and isPdp', async () => {
      disciplineFindUnique.mockResolvedValue(discipline);
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      linkFindUnique.mockResolvedValue(null);
      linkCreate.mockResolvedValue(link);

      const result = await service.link(
        'disc-1',
        { topicGroupId: 'tg-1', maxLevel: 4, isPdp: true },
        superCaller,
      );

      expect(linkCreate).toHaveBeenCalledWith({
        data: {
          disciplineId: 'disc-1',
          topicGroupId: 'tg-1',
          maxLevel: 4,
          isPdp: true,
        },
        include: { topicGroup: true },
      });
      expect(result).toEqual(link);
    });

    it('forbids PDP outside assigned disciplines', async () => {
      disciplineFindUnique.mockResolvedValue(discipline);
      userDisciplineFindUnique.mockResolvedValue(null);

      await expect(
        service.link('disc-1', { topicGroupId: 'tg-1' }, pdpCaller),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('throws ConflictException when already linked', async () => {
      disciplineFindUnique.mockResolvedValue(discipline);
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      linkFindUnique.mockResolvedValue(link);

      await expect(
        service.link('disc-1', { topicGroupId: 'tg-1' }, superCaller),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findAll', () => {
    it('lists links with PDP first', async () => {
      disciplineFindUnique.mockResolvedValue(discipline);
      linkFindMany.mockResolvedValue([link]);

      const result = await service.findAll('disc-1');

      expect(linkFindMany).toHaveBeenCalledWith({
        where: { disciplineId: 'disc-1' },
        include: { topicGroup: true },
        orderBy: [{ isPdp: 'desc' }, { createdAt: 'desc' }],
      });
      expect(result).toEqual([link]);
    });
  });

  describe('update', () => {
    it('updates maxLevel and isPdp on the link', async () => {
      disciplineFindUnique.mockResolvedValue(discipline);
      linkFindUnique.mockResolvedValue(link);
      linkUpdate.mockResolvedValue({ ...link, maxLevel: 7, isPdp: false });

      const result = await service.update(
        'disc-1',
        'tg-1',
        { maxLevel: 7, isPdp: false },
        superCaller,
      );

      expect(result.maxLevel).toBe(7);
      expect(result.isPdp).toBe(false);
    });
  });

  describe('unlink', () => {
    it('removes the link and related exclusions', async () => {
      disciplineFindUnique.mockResolvedValue(discipline);
      linkFindUnique.mockResolvedValue(link);
      transaction.mockImplementation(async (fn) =>
        fn({
          topicDisciplineExclusion: { deleteMany: exclusionDeleteMany },
          disciplineTopicGroup: { delete: linkDelete },
        }),
      );

      await service.unlink('disc-1', 'tg-1', superCaller);

      expect(exclusionDeleteMany).toHaveBeenCalled();
      expect(linkDelete).toHaveBeenCalledWith({ where: { id: 'link-1' } });
    });

    it('throws NotFoundException when link missing', async () => {
      disciplineFindUnique.mockResolvedValue(discipline);
      linkFindUnique.mockResolvedValue(null);

      await expect(
        service.unlink('disc-1', 'tg-1', superCaller),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('exclusions', () => {
    it('adds an exclusion for a linked topic', async () => {
      disciplineFindUnique.mockResolvedValue(discipline);
      topicFindUnique.mockResolvedValue({
        id: 'topic-1',
        topicGroupId: 'tg-1',
      });
      linkFindUnique.mockResolvedValue(link);
      exclusionFindUnique.mockResolvedValue(null);
      exclusionCreate.mockResolvedValue({
        id: 'ex-1',
        disciplineId: 'disc-1',
        topicId: 'topic-1',
      });

      await service.addExclusion(
        'disc-1',
        { topicId: 'topic-1' },
        superCaller,
      );

      expect(exclusionCreate).toHaveBeenCalled();
    });

    it('rejects exclusion when group is not linked', async () => {
      disciplineFindUnique.mockResolvedValue(discipline);
      topicFindUnique.mockResolvedValue({
        id: 'topic-1',
        topicGroupId: 'tg-1',
      });
      linkFindUnique.mockResolvedValue(null);

      await expect(
        service.addExclusion('disc-1', { topicId: 'topic-1' }, superCaller),
      ).rejects.toThrow(ConflictException);
    });
  });
});
