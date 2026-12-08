import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { UserDisciplinesService } from './user-disciplines.service.js';

const user = {
  id: 'user-1',
  username: 'alice',
  role: Role.USER,
  managerId: 'manager-1',
  pdpId: null as string | null,
};

const discipline = {
  id: 'disc-1',
  name: 'Mathematics',
  description: 'Numbers',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
};

const assignment = {
  id: 'ud-1',
  userId: 'user-1',
  disciplineId: 'disc-1',
  isMain: true,
  locked: true,
  createdAt: new Date('2026-01-02T00:00:00.000Z'),
  updatedAt: new Date('2026-01-02T00:00:00.000Z'),
  discipline,
};

describe('UserDisciplinesService', () => {
  const userFindUnique = vi.fn();
  const disciplineFindUnique = vi.fn();
  const findUnique = vi.fn();
  const findUniqueOrThrow = vi.fn();
  const findMany = vi.fn();
  const count = vi.fn();
  const create = vi.fn();
  const update = vi.fn();
  const updateMany = vi.fn();
  const deleteFn = vi.fn();
  const userTopicDeleteMany = vi.fn();
  const userTopicFindMany = vi.fn();
  const linkFindMany = vi.fn();
  const exclusionFindMany = vi.fn();

  const service = new UserDisciplinesService({
    user: { findUnique: userFindUnique },
    discipline: { findUnique: disciplineFindUnique },
    userDiscipline: {
      findUnique,
      findUniqueOrThrow,
      findMany,
      count,
      create,
      update,
      updateMany,
      delete: deleteFn,
    },
    userTopic: {
      deleteMany: userTopicDeleteMany,
      findMany: userTopicFindMany,
    },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        userDiscipline: {
          findMany,
          updateMany,
          update,
          delete: deleteFn,
        },
        userTopic: {
          findMany: userTopicFindMany,
          deleteMany: userTopicDeleteMany,
        },
        disciplineTopicGroup: {
          findMany: linkFindMany,
        },
        topicDisciplineExclusion: {
          findMany: exclusionFindMany,
        },
      }),
  } as unknown as PrismaService);

  beforeEach(() => {
    userFindUnique.mockReset();
    disciplineFindUnique.mockReset();
    findUnique.mockReset();
    findUniqueOrThrow.mockReset();
    findMany.mockReset();
    count.mockReset();
    create.mockReset();
    update.mockReset();
    updateMany.mockReset();
    deleteFn.mockReset();
    userTopicDeleteMany.mockReset();
    userTopicFindMany.mockReset();
    linkFindMany.mockReset();
    exclusionFindMany.mockReset();
  });

  describe('findAll', () => {
    it('lists assignments for SUPER', async () => {
      userFindUnique.mockResolvedValue(user);
      findMany.mockResolvedValue([assignment]);

      const result = await service.findAll('user-1', {
        id: 'super-1',
        role: Role.SUPER,
      });

      expect(findMany).toHaveBeenCalledWith({
        where: { userId: 'user-1' },
        include: { discipline: true },
        orderBy: [{ isMain: 'desc' }, { createdAt: 'asc' }],
      });
      expect(result).toEqual([assignment]);
    });

    it('allows the user to read their own list', async () => {
      userFindUnique.mockResolvedValue(user);
      findMany.mockResolvedValue([assignment]);

      await service.findAll('user-1', { id: 'user-1', role: Role.USER });

      expect(findMany).toHaveBeenCalled();
    });

    it('allows PDP to read an assigned user list', async () => {
      userFindUnique.mockResolvedValue({ ...user, pdpId: 'pdp-1' });
      findMany.mockResolvedValue([assignment]);

      await service.findAll('user-1', { id: 'pdp-1', role: Role.PDP });

      expect(findMany).toHaveBeenCalled();
    });

    it('forbids PDP from reading an unassigned user list', async () => {
      userFindUnique.mockResolvedValue(user);

      await expect(
        service.findAll('user-1', { id: 'pdp-1', role: Role.PDP }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('allows MANAGER to read a report in their tree', async () => {
      userFindUnique
        .mockResolvedValueOnce(user)
        .mockResolvedValueOnce({ managerId: 'manager-1' });
      findMany.mockResolvedValue([assignment]);

      await service.findAll('user-1', { id: 'manager-1', role: Role.MANAGER });

      expect(findMany).toHaveBeenCalled();
    });

    it('forbids MANAGER from reading outside their tree', async () => {
      userFindUnique
        .mockResolvedValueOnce({ ...user, managerId: 'other-manager' })
        .mockResolvedValueOnce({ managerId: 'other-manager' })
        .mockResolvedValueOnce({ managerId: null });

      await expect(
        service.findAll('user-1', { id: 'manager-1', role: Role.MANAGER }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('throws NotFoundException when user is missing', async () => {
      userFindUnique.mockResolvedValue(null);

      await expect(
        service.findAll('missing', { id: 'super-1', role: Role.SUPER }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('assign', () => {
    it('assigns the first discipline as main and locked', async () => {
      userFindUnique.mockResolvedValue(user);
      disciplineFindUnique.mockResolvedValue(discipline);
      findUnique.mockResolvedValue(null);
      count.mockResolvedValue(0);
      create.mockResolvedValue(assignment);

      const result = await service.assign(
        'user-1',
        { disciplineId: 'disc-1' },
        { id: 'super-1', role: Role.SUPER },
      );

      expect(create).toHaveBeenCalledWith({
        data: {
          userId: 'user-1',
          disciplineId: 'disc-1',
          isMain: true,
          locked: true,
        },
        include: { discipline: true },
      });
      expect(result).toEqual(assignment);
    });

    it('assigns a later discipline as non-main and locked', async () => {
      userFindUnique
        .mockResolvedValueOnce(user)
        .mockResolvedValueOnce({ managerId: 'manager-1' });
      disciplineFindUnique.mockResolvedValue(discipline);
      findUnique.mockResolvedValue(null);
      count.mockResolvedValue(1);
      create.mockResolvedValue({
        ...assignment,
        isMain: false,
        id: 'ud-2',
      });

      await service.assign(
        'user-1',
        { disciplineId: 'disc-1' },
        { id: 'manager-1', role: Role.MANAGER },
      );

      expect(create).toHaveBeenCalledWith({
        data: {
          userId: 'user-1',
          disciplineId: 'disc-1',
          isMain: false,
          locked: true,
        },
        include: { discipline: true },
      });
    });

    it('allows PDP to assign for a user linked via pdpId', async () => {
      userFindUnique.mockResolvedValue({ ...user, pdpId: 'pdp-1' });
      disciplineFindUnique.mockResolvedValue(discipline);
      findUnique.mockResolvedValue(null);
      count.mockResolvedValue(0);
      create.mockResolvedValue(assignment);

      await service.assign(
        'user-1',
        { disciplineId: 'disc-1' },
        { id: 'pdp-1', role: Role.PDP },
      );

      expect(create).toHaveBeenCalled();
    });

    it('throws ConflictException when already assigned', async () => {
      userFindUnique.mockResolvedValue(user);
      disciplineFindUnique.mockResolvedValue(discipline);
      findUnique.mockResolvedValue(assignment);

      await expect(
        service.assign(
          'user-1',
          { disciplineId: 'disc-1' },
          { id: 'super-1', role: Role.SUPER },
        ),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('throws NotFoundException when discipline is missing', async () => {
      userFindUnique.mockResolvedValue(user);
      disciplineFindUnique.mockResolvedValue(null);

      await expect(
        service.assign(
          'user-1',
          { disciplineId: 'missing' },
          { id: 'super-1', role: Role.SUPER },
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('forbids USER from assigning', async () => {
      userFindUnique.mockResolvedValue(user);

      await expect(
        service.assign(
          'user-1',
          { disciplineId: 'disc-1' },
          { id: 'user-1', role: Role.USER },
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('update', () => {
    it('clears the previous main and marks the target', async () => {
      userFindUnique.mockResolvedValue(user);
      disciplineFindUnique.mockResolvedValue({ ...discipline, id: 'disc-2' });
      findUnique.mockResolvedValue({
        ...assignment,
        id: 'ud-2',
        disciplineId: 'disc-2',
        isMain: false,
      });
      update.mockResolvedValue({
        ...assignment,
        id: 'ud-2',
        disciplineId: 'disc-2',
        isMain: true,
      });

      const result = await service.update(
        'user-1',
        'disc-2',
        { isMain: true },
        { id: 'super-1', role: Role.SUPER },
      );

      expect(updateMany).toHaveBeenCalledWith({
        where: { userId: 'user-1', isMain: true },
        data: { isMain: false },
      });
      expect(update).toHaveBeenCalledWith({
        where: { id: 'ud-2' },
        data: { isMain: true },
        include: { discipline: true },
      });
      expect(result.isMain).toBe(true);
    });

    it('returns the assignment when it is already main', async () => {
      userFindUnique.mockResolvedValue(user);
      disciplineFindUnique.mockResolvedValue(discipline);
      findUnique.mockResolvedValue(assignment);
      findUniqueOrThrow.mockResolvedValue(assignment);

      const result = await service.update(
        'user-1',
        'disc-1',
        { isMain: true },
        { id: 'super-1', role: Role.SUPER },
      );

      expect(updateMany).not.toHaveBeenCalled();
      expect(result).toEqual(assignment);
    });

    it('unlocks an assignment', async () => {
      userFindUnique.mockResolvedValue(user);
      disciplineFindUnique.mockResolvedValue(discipline);
      findUnique.mockResolvedValue(assignment);
      update.mockResolvedValue({ ...assignment, locked: false });

      const result = await service.update(
        'user-1',
        'disc-1',
        { locked: false },
        { id: 'super-1', role: Role.SUPER },
      );

      expect(update).toHaveBeenCalledWith({
        where: { id: 'ud-1' },
        data: { locked: false },
        include: { discipline: true },
      });
      expect(result.locked).toBe(false);
    });

    it('locks an assignment', async () => {
      userFindUnique
        .mockResolvedValueOnce(user)
        .mockResolvedValueOnce({ managerId: 'manager-1' });
      disciplineFindUnique.mockResolvedValue(discipline);
      findUnique.mockResolvedValue({ ...assignment, locked: false });
      update.mockResolvedValue(assignment);

      await service.update(
        'user-1',
        'disc-1',
        { locked: true },
        { id: 'manager-1', role: Role.MANAGER },
      );

      expect(update).toHaveBeenCalledWith({
        where: { id: 'ud-1' },
        data: { locked: true },
        include: { discipline: true },
      });
    });

    it('sets main and locked in one request', async () => {
      userFindUnique.mockResolvedValue(user);
      disciplineFindUnique.mockResolvedValue({ ...discipline, id: 'disc-2' });
      findUnique.mockResolvedValue({
        ...assignment,
        id: 'ud-2',
        disciplineId: 'disc-2',
        isMain: false,
        locked: true,
      });
      update.mockResolvedValue({
        ...assignment,
        id: 'ud-2',
        disciplineId: 'disc-2',
        isMain: true,
        locked: false,
      });

      await service.update(
        'user-1',
        'disc-2',
        { isMain: true, locked: false },
        { id: 'super-1', role: Role.SUPER },
      );

      expect(update).toHaveBeenCalledWith({
        where: { id: 'ud-2' },
        data: { isMain: true, locked: false },
        include: { discipline: true },
      });
    });

    it('rejects an empty update body', async () => {
      await expect(
        service.update('user-1', 'disc-1', {}, {
          id: 'super-1',
          role: Role.SUPER,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('throws NotFoundException when assignment is missing', async () => {
      userFindUnique.mockResolvedValue(user);
      disciplineFindUnique.mockResolvedValue(discipline);
      findUnique.mockResolvedValue(null);

      await expect(
        service.update(
          'user-1',
          'disc-1',
          { locked: false },
          { id: 'super-1', role: Role.SUPER },
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('forbids USER from updating', async () => {
      userFindUnique.mockResolvedValue(user);

      await expect(
        service.update(
          'user-1',
          'disc-1',
          { locked: false },
          { id: 'user-1', role: Role.USER },
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('remove', () => {
    it('removes a non-main assignment and skills not kept by remaining disciplines', async () => {
      userFindUnique.mockResolvedValue(user);
      disciplineFindUnique.mockResolvedValue(discipline);
      findUnique.mockResolvedValue({ ...assignment, isMain: false });
      findMany.mockResolvedValue([]);
      userTopicFindMany.mockResolvedValue([
        {
          topicId: 'topic-1',
          topic: { topicGroupId: 'tg-1', level: 2 },
        },
      ]);
      linkFindMany.mockResolvedValue([]);
      exclusionFindMany.mockResolvedValue([]);
      userTopicDeleteMany.mockResolvedValue({ count: 1 });
      deleteFn.mockResolvedValue(assignment);

      await service.remove('user-1', 'disc-1', {
        id: 'super-1',
        role: Role.SUPER,
      });

      expect(userTopicDeleteMany).toHaveBeenCalledWith({
        where: {
          userId: 'user-1',
          topicId: { in: ['topic-1'] },
        },
      });
      expect(deleteFn).toHaveBeenCalledWith({ where: { id: 'ud-1' } });
    });

    it('rejects removing the main assignment with 409', async () => {
      userFindUnique.mockResolvedValue(user);
      disciplineFindUnique.mockResolvedValue(discipline);
      findUnique.mockResolvedValue(assignment);

      await expect(
        service.remove('user-1', 'disc-1', {
          id: 'super-1',
          role: Role.SUPER,
        }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(deleteFn).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when assignment is missing', async () => {
      userFindUnique.mockResolvedValue(user);
      disciplineFindUnique.mockResolvedValue(discipline);
      findUnique.mockResolvedValue(null);

      await expect(
        service.remove('user-1', 'disc-1', {
          id: 'super-1',
          role: Role.SUPER,
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
