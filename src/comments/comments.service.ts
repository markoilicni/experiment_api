import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CommentEntityType, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateCommentDto } from './dto/create-comment.dto.js';
import { UpdateCommentDto } from './dto/update-comment.dto.js';

type Caller = { id: string; role: Role };

const authorSelect = {
  id: true,
  username: true,
  name: true,
  role: true,
} as const;

@Injectable()
export class CommentsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(entityType: CommentEntityType, entityId: string) {
    await this.ensureEntityExists(entityType, entityId);

    const comments = await this.prisma.comment.findMany({
      where: { entityType, entityId },
      include: { author: { select: authorSelect } },
      orderBy: { createdAt: 'asc' },
    });

    const byParent = new Map<string | null, string[]>();
    for (const comment of comments) {
      const key = comment.parentCommentId;
      const list = byParent.get(key) ?? [];
      list.push(comment.id);
      byParent.set(key, list);
    }

    const hidden = new Set<string>();

    const hideSubtree = (id: string) => {
      if (hidden.has(id)) {
        return;
      }
      hidden.add(id);
      for (const childId of byParent.get(id) ?? []) {
        hideSubtree(childId);
      }
    };

    for (const comment of comments) {
      if (!comment.deletedAt) {
        continue;
      }
      if (comment.adminDeleted) {
        hideSubtree(comment.id);
      } else {
        hidden.add(comment.id);
      }
    }

    return comments
      .filter((comment) => !hidden.has(comment.id))
      .map(({ adminDeleted: _adminDeleted, ...rest }) => rest);
  }

  async create(dto: CreateCommentDto, caller: Caller) {
    await this.ensureEntityExists(dto.entityType, dto.entityId);

    if (dto.parentCommentId) {
      const parent = await this.prisma.comment.findUnique({
        where: { id: dto.parentCommentId },
      });
      if (
        !parent ||
        parent.entityType !== dto.entityType ||
        parent.entityId !== dto.entityId
      ) {
        throw new NotFoundException(
          `Parent comment ${dto.parentCommentId} not found on this entity`,
        );
      }
      if (parent.deletedAt) {
        throw new ConflictException('Cannot reply to a deleted comment');
      }
    }

    const created = await this.prisma.comment.create({
      data: {
        body: dto.body,
        authorId: caller.id,
        entityType: dto.entityType,
        entityId: dto.entityId,
        parentCommentId: dto.parentCommentId,
      },
      include: { author: { select: authorSelect } },
    });

    const { adminDeleted: _adminDeleted, ...rest } = created;
    return rest;
  }

  async update(id: string, dto: UpdateCommentDto, caller: Caller) {
    const comment = await this.findRaw(id);
    if (comment.deletedAt) {
      throw new NotFoundException(`Comment ${id} not found`);
    }
    if (comment.authorId !== caller.id) {
      throw new ForbiddenException('Only the author may edit this comment');
    }

    const updated = await this.prisma.comment.update({
      where: { id },
      data: { body: dto.body },
      include: { author: { select: authorSelect } },
    });

    const { adminDeleted: _adminDeleted, ...rest } = updated;
    return rest;
  }

  async remove(id: string, caller: Caller) {
    const comment = await this.findRaw(id);
    if (comment.deletedAt) {
      throw new NotFoundException(`Comment ${id} not found`);
    }

    const isAdmin =
      caller.role === Role.SUPER || caller.role === Role.MANAGER;

    if (!isAdmin && comment.authorId !== caller.id) {
      throw new ForbiddenException('Cannot delete this comment');
    }

    if (!isAdmin) {
      const liveReplies = await this.prisma.comment.count({
        where: {
          parentCommentId: id,
          deletedAt: null,
        },
      });
      if (liveReplies > 0) {
        throw new ConflictException(
          'Cannot delete a comment that still has replies',
        );
      }
    }

    await this.prisma.comment.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        adminDeleted: isAdmin,
      },
    });
  }

  private async findRaw(id: string) {
    const comment = await this.prisma.comment.findUnique({ where: { id } });
    if (!comment) {
      throw new NotFoundException(`Comment ${id} not found`);
    }
    return comment;
  }

  private async ensureEntityExists(
    entityType: CommentEntityType,
    entityId: string,
  ) {
    if (entityType === CommentEntityType.TOPIC) {
      const topic = await this.prisma.topic.findUnique({
        where: { id: entityId },
      });
      if (!topic) {
        throw new NotFoundException(`Topic ${entityId} not found`);
      }
      return;
    }

    throw new NotFoundException(
      `Unsupported entity type ${String(entityType)}`,
    );
  }
}
