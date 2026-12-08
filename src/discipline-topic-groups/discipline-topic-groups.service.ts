import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  assertDisciplineWriteAccess,
  type CatalogWriter,
} from '../disciplines/assert-discipline-write-access.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateTopicExclusionDto } from './dto/create-topic-exclusion.dto.js';
import { LinkTopicGroupDto } from './dto/link-topic-group.dto.js';
import { UpdateDisciplineTopicGroupDto } from './dto/update-discipline-topic-group.dto.js';

const linkInclude = {
  topicGroup: true,
} as const;

@Injectable()
export class DisciplineTopicGroupsService {
  constructor(private readonly prisma: PrismaService) {}

  async link(
    disciplineId: string,
    dto: LinkTopicGroupDto,
    caller: CatalogWriter,
  ) {
    await this.ensureDisciplineExists(disciplineId);
    await assertDisciplineWriteAccess(this.prisma, disciplineId, caller);
    await this.ensureTopicGroupExists(dto.topicGroupId);

    const existing = await this.prisma.disciplineTopicGroup.findUnique({
      where: {
        disciplineId_topicGroupId: {
          disciplineId,
          topicGroupId: dto.topicGroupId,
        },
      },
    });
    if (existing) {
      throw new ConflictException(
        'Topic group is already linked to this discipline',
      );
    }

    return this.prisma.disciplineTopicGroup.create({
      data: {
        disciplineId,
        topicGroupId: dto.topicGroupId,
        maxLevel: dto.maxLevel === undefined ? null : dto.maxLevel,
        isPdp: dto.isPdp ?? false,
      },
      include: linkInclude,
    });
  }

  async findAll(disciplineId: string) {
    await this.ensureDisciplineExists(disciplineId);

    return this.prisma.disciplineTopicGroup.findMany({
      where: { disciplineId },
      include: linkInclude,
      orderBy: [{ isPdp: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async update(
    disciplineId: string,
    topicGroupId: string,
    dto: UpdateDisciplineTopicGroupDto,
    caller: CatalogWriter,
  ) {
    await this.ensureDisciplineExists(disciplineId);
    await assertDisciplineWriteAccess(this.prisma, disciplineId, caller);
    const link = await this.ensureLinkExists(disciplineId, topicGroupId);

    return this.prisma.disciplineTopicGroup.update({
      where: { id: link.id },
      data: {
        ...(dto.maxLevel !== undefined ? { maxLevel: dto.maxLevel } : {}),
        ...(dto.isPdp !== undefined ? { isPdp: dto.isPdp } : {}),
      },
      include: linkInclude,
    });
  }

  async unlink(
    disciplineId: string,
    topicGroupId: string,
    caller: CatalogWriter,
  ) {
    await this.ensureDisciplineExists(disciplineId);
    await assertDisciplineWriteAccess(this.prisma, disciplineId, caller);
    const link = await this.ensureLinkExists(disciplineId, topicGroupId);

    await this.prisma.$transaction(async (tx) => {
      await tx.topicDisciplineExclusion.deleteMany({
        where: {
          disciplineId,
          topic: { topicGroupId },
        },
      });
      await tx.disciplineTopicGroup.delete({ where: { id: link.id } });
    });
  }

  async addExclusion(
    disciplineId: string,
    dto: CreateTopicExclusionDto,
    caller: CatalogWriter,
  ) {
    await this.ensureDisciplineExists(disciplineId);
    await assertDisciplineWriteAccess(this.prisma, disciplineId, caller);

    const topic = await this.prisma.topic.findUnique({
      where: { id: dto.topicId },
    });
    if (!topic) {
      throw new NotFoundException(`Topic ${dto.topicId} not found`);
    }

    const link = await this.prisma.disciplineTopicGroup.findUnique({
      where: {
        disciplineId_topicGroupId: {
          disciplineId,
          topicGroupId: topic.topicGroupId,
        },
      },
    });
    if (!link) {
      throw new ConflictException(
        'Topic group is not linked to this discipline',
      );
    }

    const existing = await this.prisma.topicDisciplineExclusion.findUnique({
      where: {
        disciplineId_topicId: {
          disciplineId,
          topicId: dto.topicId,
        },
      },
    });
    if (existing) {
      throw new ConflictException(
        'Topic is already excluded from this discipline',
      );
    }

    return this.prisma.topicDisciplineExclusion.create({
      data: {
        disciplineId,
        topicId: dto.topicId,
      },
      include: { topic: true },
    });
  }

  async listExclusions(disciplineId: string) {
    await this.ensureDisciplineExists(disciplineId);

    return this.prisma.topicDisciplineExclusion.findMany({
      where: { disciplineId },
      include: { topic: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async removeExclusion(
    disciplineId: string,
    topicId: string,
    caller: CatalogWriter,
  ) {
    await this.ensureDisciplineExists(disciplineId);
    await assertDisciplineWriteAccess(this.prisma, disciplineId, caller);

    const exclusion = await this.prisma.topicDisciplineExclusion.findUnique({
      where: {
        disciplineId_topicId: { disciplineId, topicId },
      },
    });
    if (!exclusion) {
      throw new NotFoundException(
        `Topic ${topicId} is not excluded from discipline ${disciplineId}`,
      );
    }

    await this.prisma.topicDisciplineExclusion.delete({
      where: { id: exclusion.id },
    });
  }

  private async ensureDisciplineExists(id: string) {
    const discipline = await this.prisma.discipline.findUnique({
      where: { id },
    });
    if (!discipline) {
      throw new NotFoundException(`Discipline ${id} not found`);
    }
    return discipline;
  }

  private async ensureTopicGroupExists(id: string) {
    const topicGroup = await this.prisma.topicGroup.findUnique({
      where: { id },
    });
    if (!topicGroup) {
      throw new NotFoundException(`Topic group ${id} not found`);
    }
    return topicGroup;
  }

  private async ensureLinkExists(disciplineId: string, topicGroupId: string) {
    const link = await this.prisma.disciplineTopicGroup.findUnique({
      where: {
        disciplineId_topicGroupId: { disciplineId, topicGroupId },
      },
    });
    if (!link) {
      throw new NotFoundException(
        `Topic group ${topicGroupId} is not linked to discipline ${disciplineId}`,
      );
    }
    return link;
  }
}
