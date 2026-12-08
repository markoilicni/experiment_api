import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import {
  type CatalogWriter,
} from '../disciplines/assert-discipline-write-access.js';
import { assertTopicGroupWriteAccess } from '../disciplines/assert-topic-group-write-access.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateTopicGroupDto } from './dto/create-topic-group.dto.js';
import { UpdateTopicGroupDto } from './dto/update-topic-group.dto.js';

@Injectable()
export class TopicGroupsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateTopicGroupDto, caller: CatalogWriter) {
    if (caller.role !== Role.SUPER) {
      throw new ForbiddenException(
        'Only SUPER may create shared topic groups',
      );
    }
    await this.ensureNameAvailable(dto.name);

    return this.prisma.topicGroup.create({
      data: {
        name: dto.name,
        description: dto.description,
      },
    });
  }

  async findAll() {
    return this.prisma.topicGroup.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const topicGroup = await this.prisma.topicGroup.findUnique({
      where: { id },
    });
    if (!topicGroup) {
      throw new NotFoundException(`Topic group ${id} not found`);
    }
    return topicGroup;
  }

  async update(id: string, dto: UpdateTopicGroupDto, caller: CatalogWriter) {
    await this.findOne(id);
    await assertTopicGroupWriteAccess(this.prisma, id, caller);

    if (dto.name !== undefined) {
      await this.ensureNameAvailable(dto.name, id);
    }

    return this.prisma.topicGroup.update({
      where: { id },
      data: {
        name: dto.name,
        description: dto.description,
      },
    });
  }

  async remove(id: string, caller: CatalogWriter) {
    await this.findOne(id);
    await assertTopicGroupWriteAccess(this.prisma, id, caller);

    const topicCount = await this.prisma.topic.count({
      where: { topicGroupId: id },
    });
    if (topicCount > 0) {
      throw new ConflictException(
        'Cannot delete topic group with existing topics',
      );
    }

    const linkCount = await this.prisma.disciplineTopicGroup.count({
      where: { topicGroupId: id },
    });
    if (linkCount > 0) {
      throw new ConflictException(
        'Cannot delete topic group while linked to disciplines',
      );
    }

    await this.prisma.topicGroup.delete({ where: { id } });
  }

  private async ensureNameAvailable(name: string, excludeId?: string) {
    const existing = await this.prisma.topicGroup.findFirst({
      where: {
        name,
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
    });
    if (existing) {
      throw new ConflictException('Topic group name already exists');
    }
  }
}
