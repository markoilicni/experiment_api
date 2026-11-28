import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { ListUserTopicsQueryDto } from './dto/list-user-topics-query.dto.js';
import { SetUserTopicDto } from './dto/set-user-topic.dto.js';

type Caller = { id: string; role: Role };

const skillInclude = {
  topic: {
    include: {
      topicGroup: true,
    },
  },
} as const;

@Injectable()
export class UserTopicsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId: string, query: ListUserTopicsQueryDto, caller: Caller) {
    await this.ensureUserExists(userId);
    this.assertCanRead(userId, caller);

    return this.prisma.userTopic.findMany({
      where: {
        userId,
        checked: true,
        ...(query.disciplineId
          ? {
              topic: {
                topicGroup: { disciplineId: query.disciplineId },
              },
            }
          : {}),
      },
      include: skillInclude,
      orderBy: { createdAt: 'asc' },
    });
  }

  async set(
    userId: string,
    topicId: string,
    dto: SetUserTopicDto,
    caller: Caller,
  ) {
    await this.ensureUserExists(userId);

    const topic = await this.prisma.topic.findUnique({
      where: { id: topicId },
      include: { topicGroup: true },
    });
    if (!topic) {
      throw new NotFoundException(`Topic ${topicId} not found`);
    }

    const disciplineId = topic.topicGroup.disciplineId;
    const assignment = await this.prisma.userDiscipline.findUnique({
      where: {
        userId_disciplineId: { userId, disciplineId },
      },
    });
    if (!assignment) {
      throw new ConflictException(
        'Topic does not belong to a discipline assigned to this user',
      );
    }

    this.assertCanWrite(userId, caller, assignment.locked);

    if (dto.checked) {
      return this.prisma.userTopic.upsert({
        where: {
          userId_topicId: { userId, topicId },
        },
        create: {
          userId,
          topicId,
          checked: true,
        },
        update: {
          checked: true,
        },
        include: skillInclude,
      });
    }

    await this.prisma.userTopic.deleteMany({
      where: { userId, topicId },
    });

    return { userId, topicId, checked: false as const };
  }

  private assertCanRead(userId: string, caller: Caller) {
    if (
      caller.role === Role.SUPER ||
      caller.role === Role.MANAGER ||
      caller.id === userId
    ) {
      return;
    }
    throw new ForbiddenException('Cannot read this user topics');
  }

  private assertCanWrite(userId: string, caller: Caller, locked: boolean) {
    if (caller.role === Role.SUPER || caller.role === Role.MANAGER) {
      return;
    }
    if (caller.id !== userId) {
      throw new ForbiddenException('Cannot change this user topics');
    }
    if (locked) {
      throw new ForbiddenException(
        'Cannot change skills while this discipline is locked',
      );
    }
  }

  private async ensureUserExists(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException(`User ${userId} not found`);
    }
    return user;
  }
}
