import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { TopicsService } from './topics.service.js';

const topicGroup = {
  id: 'tg-1',
  name: 'Core',
  disciplineId: 'disc-1',
};

const topic = {
  id: 'topic-1',
  name: 'Closures',
  description: 'Lexical capture',
  isPdp: false,
  content: null,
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
  });

  describe('create', () => {
    it('creates a topic when the name is free', async () => {
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      findFirst.mockResolvedValue(null);
      create.mockResolvedValue(topic);

      const result = await service.create('tg-1', {
        name: 'Closures',
        description: 'Lexical capture',
      });

      expect(create).toHaveBeenCalledWith({
        data: {
          name: 'Closures',
          description: 'Lexical capture',
          isPdp: false,
          content: undefined,
          topicGroupId: 'tg-1',
        },
      });
      expect(result).toEqual(topic);
    });

    it('stores content JSON when provided', async () => {
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      findFirst.mockResolvedValue(null);
      const content = {
        intro: 'Intro',
        subtopics: [{ title: 'Basics', points: ['A'] }],
        keyTakeaways: ['A'],
        interviewMisconceptions: [],
        resources: [
          { title: 'Doc', url: 'https://example.com', why: 'Primary reference' },
        ],
      };
      create.mockResolvedValue({ ...topic, content });

      await service.create('tg-1', { name: 'Closures', content });

      expect(create).toHaveBeenCalledWith({
        data: {
          name: 'Closures',
          description: undefined,
          isPdp: false,
          content,
          topicGroupId: 'tg-1',
        },
      });
    });

    it('throws ConflictException when the name already exists', async () => {
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      findFirst.mockResolvedValue(topic);

      await expect(
        service.create('tg-1', { name: 'Closures' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('throws NotFoundException when the topic group is missing', async () => {
      topicGroupFindUnique.mockResolvedValue(null);

      await expect(
        service.create('missing', { name: 'Closures' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('createBatch', () => {
    it('creates all topics in a transaction', async () => {
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      findFirst.mockResolvedValue(null);
      const created = [topic, { ...topic, id: 'topic-2', name: 'Promises' }];
      transaction.mockResolvedValue(created);

      const result = await service.createBatch('tg-1', [
        { name: 'Closures' },
        { name: 'Promises', isPdp: true },
      ]);

      expect(transaction).toHaveBeenCalled();
      expect(result).toEqual(created);
    });

    it('rejects duplicate names inside the batch', async () => {
      topicGroupFindUnique.mockResolvedValue(topicGroup);

      await expect(
        service.createBatch('tg-1', [
          { name: 'Closures' },
          { name: 'Closures' },
        ]),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(transaction).not.toHaveBeenCalled();
    });

    it('rejects when a name already exists in the group', async () => {
      topicGroupFindUnique.mockResolvedValue(topicGroup);
      findFirst.mockResolvedValue(topic);

      await expect(
        service.createBatch('tg-1', [{ name: 'Closures' }]),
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

  describe('update', () => {
    it('updates fields and can clear content', async () => {
      findUnique.mockResolvedValue(topic);
      update.mockResolvedValue({ ...topic, content: null, isPdp: true });

      const result = await service.update('topic-1', {
        isPdp: true,
        content: null,
      });

      expect(update).toHaveBeenCalledWith({
        where: { id: 'topic-1' },
        data: {
          name: undefined,
          description: undefined,
          isPdp: true,
          topicGroupId: undefined,
          content: Prisma.DbNull,
        },
      });
      expect(result.isPdp).toBe(true);
    });

    it('checks name uniqueness when moving topic groups', async () => {
      findUnique.mockResolvedValue(topic);
      topicGroupFindUnique.mockResolvedValue({
        ...topicGroup,
        id: 'tg-2',
      });
      findFirst.mockResolvedValue(null);
      update.mockResolvedValue({ ...topic, topicGroupId: 'tg-2' });

      await service.update('topic-1', { topicGroupId: 'tg-2' });

      expect(topicGroupFindUnique).toHaveBeenCalledWith({
        where: { id: 'tg-2' },
      });
      expect(findFirst).toHaveBeenCalled();
    });

    it('throws ConflictException on name clash', async () => {
      findUnique.mockResolvedValue(topic);
      findFirst.mockResolvedValue({ ...topic, id: 'topic-2' });

      await expect(
        service.update('topic-1', { name: 'Promises' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('remove', () => {
    it('deletes the topic', async () => {
      findUnique.mockResolvedValue(topic);
      deleteFn.mockResolvedValue(topic);

      await service.remove('topic-1');

      expect(deleteFn).toHaveBeenCalledWith({ where: { id: 'topic-1' } });
    });

    it('throws NotFoundException when missing', async () => {
      findUnique.mockResolvedValue(null);

      await expect(service.remove('missing')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
