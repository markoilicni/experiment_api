import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { findEffectiveDisciplineIdsForTopic } from '../disciplines/curriculum-visibility.js';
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

    if (!query.disciplineId) {
      return this.prisma.userTopic.findMany({
        where: {
          userId,
          checked: true,
        },
        include: skillInclude,
        orderBy: { createdAt: 'asc' },
      });
    }

    const skills = await this.prisma.userTopic.findMany({
      where: {
        userId,
        checked: true,
      },
      include: skillInclude,
      orderBy: { createdAt: 'asc' },
    });

    const matching: typeof skills = [];
    for (const skill of skills) {
      const effective = await findEffectiveDisciplineIdsForTopic(
        this.prisma,
        skill.topic,
        [query.disciplineId],
      );
      if (effective.length > 0) {
        matching.push(skill);
      }
    }
    return matching;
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

    const assignments = await this.prisma.userDiscipline.findMany({
      where: { userId },
    });
    const assignmentDisciplineIds = assignments.map((row) => row.disciplineId);

    const effectiveDisciplineIds = await findEffectiveDisciplineIdsForTopic(
      this.prisma,
      topic,
      assignmentDisciplineIds,
    );
    if (effectiveDisciplineIds.length === 0) {
      throw new ConflictException(
        'Topic does not belong to a discipline assigned to this user',
      );
    }

    const matchingAssignments = assignments.filter((row) =>
      effectiveDisciplineIds.includes(row.disciplineId),
    );
    const unlocked = matchingAssignments.some((row) => !row.locked);
    const allLocked = matchingAssignments.every((row) => row.locked);

    this.assertCanWrite(userId, caller, allLocked && !unlocked);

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
