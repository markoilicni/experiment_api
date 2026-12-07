import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { CommentEntityType, Role } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { CommentsService } from './comments.service.js';

const author = {
  id: 'user-1',
  username: 'alice',
  name: 'Alice',
  role: Role.USER,
};

const topic = { id: 'topic-1', name: 'Closures' };

const baseComment = {
  id: 'c-1',
  body: 'Hello',
  authorId: 'user-1',
  entityType: CommentEntityType.TOPIC,
  entityId: 'topic-1',
  parentCommentId: null,
  deletedAt: null,
  adminDeleted: false,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  author,
};

describe('CommentsService', () => {
  const topicFindUnique = vi.fn();
  const commentFindMany = vi.fn();
  const commentFindUnique = vi.fn();
  const commentCreate = vi.fn();
  const commentUpdate = vi.fn();
  const commentCount = vi.fn();

  const service = new CommentsService({
    topic: { findUnique: topicFindUnique },
    comment: {
      findMany: commentFindMany,
      findUnique: commentFindUnique,
      create: commentCreate,
      update: commentUpdate,
      count: commentCount,
    },
  } as unknown as PrismaService);

  beforeEach(() => {
    topicFindUnique.mockReset();
    commentFindMany.mockReset();
    commentFindUnique.mockReset();
    commentCreate.mockReset();
    commentUpdate.mockReset();
    commentCount.mockReset();
  });

  describe('findAll', () => {
    it('returns visible comments and hides author-deleted leaves', async () => {
      topicFindUnique.mockResolvedValue(topic);
      commentFindMany.mockResolvedValue([
        baseComment,
        {
          ...baseComment,
          id: 'c-2',
          body: 'Gone',
          deletedAt: new Date(),
          adminDeleted: false,
        },
      ]);

      const result = await service.findAll(
        CommentEntityType.TOPIC,
        'topic-1',
      );

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('c-1');
      expect(result[0]).not.toHaveProperty('adminDeleted');
    });

    it('hides admin-deleted nodes and their descendants', async () => {
      topicFindUnique.mockResolvedValue(topic);
      commentFindMany.mockResolvedValue([
        {
          ...baseComment,
          id: 'c-1',
          deletedAt: new Date(),
          adminDeleted: true,
        },
        {
          ...baseComment,
          id: 'c-2',
          parentCommentId: 'c-1',
          body: 'Child',
        },
        {
          ...baseComment,
          id: 'c-3',
          body: 'Sibling',
        },
      ]);

      const result = await service.findAll(
        CommentEntityType.TOPIC,
        'topic-1',
      );

      expect(result.map((c) => c.id)).toEqual(['c-3']);
    });

    it('throws when the topic does not exist', async () => {
      topicFindUnique.mockResolvedValue(null);

      await expect(
        service.findAll(CommentEntityType.TOPIC, 'missing'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('create', () => {
    it('creates a root comment', async () => {
      topicFindUnique.mockResolvedValue(topic);
      commentCreate.mockResolvedValue(baseComment);

      const result = await service.create(
        {
          entityType: CommentEntityType.TOPIC,
          entityId: 'topic-1',
          body: 'Hello',
        },
        { id: 'user-1', role: Role.USER },
      );

      expect(commentCreate).toHaveBeenCalledWith({
        data: {
          body: 'Hello',
          authorId: 'user-1',
          entityType: CommentEntityType.TOPIC,
          entityId: 'topic-1',
          parentCommentId: undefined,
        },
        include: {
          author: {
            select: {
              id: true,
              username: true,
              name: true,
              role: true,
            },
          },
        },
      });
      expect(result.id).toBe('c-1');
    });

    it('rejects replies to deleted parents', async () => {
      topicFindUnique.mockResolvedValue(topic);
      commentFindUnique.mockResolvedValue({
        ...baseComment,
        deletedAt: new Date(),
      });

      await expect(
        service.create(
          {
            entityType: CommentEntityType.TOPIC,
            entityId: 'topic-1',
            body: 'Reply',
            parentCommentId: 'c-1',
          },
          { id: 'user-2', role: Role.USER },
        ),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('rejects parents on a different entity', async () => {
      topicFindUnique.mockResolvedValue(topic);
      commentFindUnique.mockResolvedValue({
        ...baseComment,
        entityId: 'other-topic',
      });

      await expect(
        service.create(
          {
            entityType: CommentEntityType.TOPIC,
            entityId: 'topic-1',
            body: 'Reply',
            parentCommentId: 'c-1',
          },
          { id: 'user-2', role: Role.USER },
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('update', () => {
    it('lets the author update the body', async () => {
      commentFindUnique.mockResolvedValue(baseComment);
      commentUpdate.mockResolvedValue({ ...baseComment, body: 'Edited' });

      const result = await service.update(
        'c-1',
        { body: 'Edited' },
        { id: 'user-1', role: Role.USER },
      );

      expect(result.body).toBe('Edited');
    });

    it('forbids non-authors', async () => {
      commentFindUnique.mockResolvedValue(baseComment);

      await expect(
        service.update(
          'c-1',
          { body: 'Edited' },
          { id: 'user-2', role: Role.SUPER },
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('returns 404 for soft-deleted comments', async () => {
      commentFindUnique.mockResolvedValue({
        ...baseComment,
        deletedAt: new Date(),
      });

      await expect(
        service.update(
          'c-1',
          { body: 'Edited' },
          { id: 'user-1', role: Role.USER },
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('remove', () => {
    it('lets the author soft-delete a leaf', async () => {
      commentFindUnique.mockResolvedValue(baseComment);
      commentCount.mockResolvedValue(0);
      commentUpdate.mockResolvedValue({
        ...baseComment,
        deletedAt: new Date(),
      });

      await service.remove('c-1', { id: 'user-1', role: Role.USER });

      expect(commentUpdate).toHaveBeenCalledWith({
        where: { id: 'c-1' },
        data: {
          deletedAt: expect.any(Date),
          adminDeleted: false,
        },
      });
    });

    it('rejects author delete when live replies exist', async () => {
      commentFindUnique.mockResolvedValue(baseComment);
      commentCount.mockResolvedValue(1);

      await expect(
        service.remove('c-1', { id: 'user-1', role: Role.USER }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('lets SUPER soft-delete with adminDeleted true', async () => {
      commentFindUnique.mockResolvedValue(baseComment);
      commentUpdate.mockResolvedValue({
        ...baseComment,
        deletedAt: new Date(),
        adminDeleted: true,
      });

      await service.remove('c-1', { id: 'super-1', role: Role.SUPER });

      expect(commentUpdate).toHaveBeenCalledWith({
        where: { id: 'c-1' },
        data: {
          deletedAt: expect.any(Date),
          adminDeleted: true,
        },
      });
      expect(commentCount).not.toHaveBeenCalled();
    });

    it('forbids unrelated users', async () => {
      commentFindUnique.mockResolvedValue(baseComment);

      await expect(
        service.remove('c-1', { id: 'user-2', role: Role.USER }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });
});
