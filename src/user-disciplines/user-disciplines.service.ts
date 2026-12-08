import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { AssignDisciplineDto } from './dto/assign-discipline.dto.js';
import { UpdateUserDisciplineDto } from './dto/update-user-discipline.dto.js';

type Caller = { id: string; role: Role };

const assignmentInclude = {
  discipline: true,
} as const;

@Injectable()
export class UserDisciplinesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId: string, caller: Caller) {
    const subject = await this.ensureUserExists(userId);
    await this.assertCanRead(subject, caller);

    return this.prisma.userDiscipline.findMany({
      where: { userId },
      include: assignmentInclude,
      orderBy: [{ isMain: 'desc' }, { createdAt: 'asc' }],
    });
  }

  async assign(userId: string, dto: AssignDisciplineDto, caller: Caller) {
    const subject = await this.ensureUserExists(userId);
    await this.assertCanManage(subject, caller);
    await this.ensureDisciplineExists(dto.disciplineId);

    const existing = await this.prisma.userDiscipline.findUnique({
      where: {
        userId_disciplineId: {
          userId,
          disciplineId: dto.disciplineId,
        },
      },
    });
    if (existing) {
      throw new ConflictException('Discipline already assigned to this user');
    }

    const assignmentCount = await this.prisma.userDiscipline.count({
      where: { userId },
    });

    return this.prisma.userDiscipline.create({
      data: {
        userId,
        disciplineId: dto.disciplineId,
        isMain: assignmentCount === 0,
        locked: true,
      },
      include: assignmentInclude,
    });
  }

  async update(
    userId: string,
    disciplineId: string,
    dto: UpdateUserDisciplineDto,
    caller: Caller,
  ) {
    if (dto.isMain === undefined && dto.locked === undefined) {
      throw new BadRequestException('Provide isMain and/or locked');
    }

    const subject = await this.ensureUserExists(userId);
    await this.assertCanManage(subject, caller);
    await this.ensureDisciplineExists(disciplineId);

    const assignment = await this.prisma.userDiscipline.findUnique({
      where: {
        userId_disciplineId: { userId, disciplineId },
      },
    });
    if (!assignment) {
      throw new NotFoundException(
        `Discipline ${disciplineId} is not assigned to user ${userId}`,
      );
    }

    if (dto.isMain === true && !assignment.isMain) {
      return this.prisma.$transaction(async (tx) => {
        await tx.userDiscipline.updateMany({
          where: { userId, isMain: true },
          data: { isMain: false },
        });
        return tx.userDiscipline.update({
          where: { id: assignment.id },
          data: {
            isMain: true,
            ...(dto.locked !== undefined ? { locked: dto.locked } : {}),
          },
          include: assignmentInclude,
        });
      });
    }

    if (dto.locked === undefined && dto.isMain === true) {
      return this.prisma.userDiscipline.findUniqueOrThrow({
        where: { id: assignment.id },
        include: assignmentInclude,
      });
    }

    return this.prisma.userDiscipline.update({
      where: { id: assignment.id },
      data: { locked: dto.locked },
      include: assignmentInclude,
    });
  }

  async remove(userId: string, disciplineId: string, caller: Caller) {
    const subject = await this.ensureUserExists(userId);
    await this.assertCanManage(subject, caller);
    await this.ensureDisciplineExists(disciplineId);

    const assignment = await this.prisma.userDiscipline.findUnique({
      where: {
        userId_disciplineId: { userId, disciplineId },
      },
    });
    if (!assignment) {
      throw new NotFoundException(
        `Discipline ${disciplineId} is not assigned to user ${userId}`,
      );
    }

    if (assignment.isMain) {
      throw new ConflictException(
        'Cannot remove the main discipline. Mark another discipline as main first.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      const remainingDisciplineIds = (
        await tx.userDiscipline.findMany({
          where: { userId, NOT: { disciplineId } },
          select: { disciplineId: true },
        })
      ).map((row) => row.disciplineId);

      const skills = await tx.userTopic.findMany({
        where: { userId },
        include: { topic: true },
      });

      const topicIdsToDelete: string[] = [];
      for (const skill of skills) {
        if (remainingDisciplineIds.length === 0) {
          topicIdsToDelete.push(skill.topicId);
          continue;
        }

        const links = await tx.disciplineTopicGroup.findMany({
          where: {
            topicGroupId: skill.topic.topicGroupId,
            disciplineId: { in: remainingDisciplineIds },
          },
        });
        const exclusions = await tx.topicDisciplineExclusion.findMany({
          where: {
            topicId: skill.topicId,
            disciplineId: { in: remainingDisciplineIds },
          },
        });
        const excluded = new Set(exclusions.map((row) => row.disciplineId));

        const stillEffective = links.some((link) => {
          if (excluded.has(link.disciplineId)) {
            return false;
          }
          if (link.maxLevel != null && skill.topic.level > link.maxLevel) {
            return false;
          }
          return true;
        });

        if (!stillEffective) {
          topicIdsToDelete.push(skill.topicId);
        }
      }

      if (topicIdsToDelete.length > 0) {
        await tx.userTopic.deleteMany({
          where: {
            userId,
            topicId: { in: topicIdsToDelete },
          },
        });
      }

      await tx.userDiscipline.delete({ where: { id: assignment.id } });
    });
  }

  private async assertCanRead(
    subject: { id: string; pdpId: string | null },
    caller: Caller,
  ) {
    if (caller.role === Role.SUPER || caller.id === subject.id) {
      return;
    }
    if (caller.role === Role.MANAGER) {
      if (await this.isInManagerTree(caller.id, subject.id)) {
        return;
      }
      throw new ForbiddenException('Cannot read this user disciplines');
    }
    if (caller.role === Role.PDP && subject.pdpId === caller.id) {
      return;
    }
    throw new ForbiddenException('Cannot read this user disciplines');
  }

  private async assertCanManage(
    subject: { id: string; pdpId: string | null },
    caller: Caller,
  ) {
    if (caller.role === Role.SUPER) {
      return;
    }
    if (caller.role === Role.MANAGER) {
      if (
        caller.id === subject.id ||
        (await this.isInManagerTree(caller.id, subject.id))
      ) {
        return;
      }
      throw new ForbiddenException('Cannot manage this user disciplines');
    }
    if (caller.role === Role.PDP) {
      if (caller.id === subject.id || subject.pdpId === caller.id) {
        return;
      }
      throw new ForbiddenException('Cannot manage this user disciplines');
    }
    throw new ForbiddenException('Cannot manage user disciplines');
  }

  private async isInManagerTree(
    managerId: string,
    userId: string,
  ): Promise<boolean> {
    let currentId: string | null = userId;
    const seen = new Set<string>();
    while (currentId) {
      if (seen.has(currentId)) {
        return false;
      }
      seen.add(currentId);
      const current: { managerId: string | null } | null =
        await this.prisma.user.findUnique({
          where: { id: currentId },
          select: { managerId: true },
        });
      if (!current?.managerId) {
        return false;
      }
      if (current.managerId === managerId) {
        return true;
      }
      currentId = current.managerId;
    }
    return false;
  }

  private async ensureUserExists(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException(`User ${userId} not found`);
    }
    return user;
  }

  private async ensureDisciplineExists(disciplineId: string) {
    const discipline = await this.prisma.discipline.findUnique({
      where: { id: disciplineId },
    });
    if (!discipline) {
      throw new NotFoundException(`Discipline ${disciplineId} not found`);
    }
    return discipline;
  }
}
