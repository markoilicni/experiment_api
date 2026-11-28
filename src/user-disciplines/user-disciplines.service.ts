import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { AssignDisciplineDto } from './dto/assign-discipline.dto.js';

type Caller = { id: string; role: Role };

const assignmentInclude = {
  discipline: true,
} as const;

@Injectable()
export class UserDisciplinesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId: string, caller: Caller) {
    await this.ensureUserExists(userId);
    this.assertCanRead(userId, caller);

    return this.prisma.userDiscipline.findMany({
      where: { userId },
      include: assignmentInclude,
      orderBy: [{ isMain: 'desc' }, { createdAt: 'asc' }],
    });
  }

  async assign(userId: string, dto: AssignDisciplineDto, caller: Caller) {
    this.assertCanWrite(caller);
    await this.ensureUserExists(userId);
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
      },
      include: assignmentInclude,
    });
  }

  async setMain(userId: string, disciplineId: string, caller: Caller) {
    this.assertCanWrite(caller);
    await this.ensureUserExists(userId);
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
      return this.prisma.userDiscipline.findUniqueOrThrow({
        where: { id: assignment.id },
        include: assignmentInclude,
      });
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.userDiscipline.updateMany({
        where: { userId, isMain: true },
        data: { isMain: false },
      });
      return tx.userDiscipline.update({
        where: { id: assignment.id },
        data: { isMain: true },
        include: assignmentInclude,
      });
    });
  }

  async remove(userId: string, disciplineId: string, caller: Caller) {
    this.assertCanWrite(caller);
    await this.ensureUserExists(userId);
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

    await this.prisma.userDiscipline.delete({ where: { id: assignment.id } });
  }

  private assertCanRead(userId: string, caller: Caller) {
    if (
      caller.role === Role.SUPER ||
      caller.role === Role.MANAGER ||
      caller.id === userId
    ) {
      return;
    }
    throw new ForbiddenException('Cannot read this user disciplines');
  }

  private assertCanWrite(caller: Caller) {
    if (caller.role === Role.SUPER || caller.role === Role.MANAGER) {
      return;
    }
    throw new ForbiddenException('Cannot manage user disciplines');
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
