import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  assertDisciplineWriteAccess,
  type CatalogWriter,
} from '../disciplines/assert-discipline-write-access.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateTopicDto } from './dto/create-topic.dto.js';
import { TopicContentDto } from './dto/topic-content.dto.js';
import { UpdateTopicDto } from './dto/update-topic.dto.js';

function toJsonValue(
  content: TopicContentDto | null | undefined,
): Prisma.InputJsonValue | typeof Prisma.DbNull | undefined {
  if (content === undefined) {
    return undefined;
  }
  if (content === null) {
    return Prisma.DbNull;
  }
  return content as unknown as Prisma.InputJsonValue;
}

@Injectable()
export class TopicsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    topicGroupId: string,
    dto: CreateTopicDto,
    caller: CatalogWriter,
  ) {
    const topicGroup = await this.ensureTopicGroupExists(topicGroupId);
    await assertDisciplineWriteAccess(
      this.prisma,
      topicGroup.disciplineId,
      caller,
    );
    await this.ensureNameAvailable(topicGroupId, dto.name);

    return this.prisma.topic.create({
      data: {
        name: dto.name,
        description: dto.description,
        isPdp: dto.isPdp ?? false,
        content: toJsonValue(dto.content),
        topicGroupId,
      },
    });
  }

  async createBatch(
    topicGroupId: string,
    dtos: CreateTopicDto[],
    caller: CatalogWriter,
  ) {
    const topicGroup = await this.ensureTopicGroupExists(topicGroupId);
    await assertDisciplineWriteAccess(
      this.prisma,
      topicGroup.disciplineId,
      caller,
    );

    const names = dtos.map((dto) => dto.name);
    if (new Set(names).size !== names.length) {
      throw new ConflictException(
        'Topic name already exists in this topic group',
      );
    }

    for (const name of names) {
      await this.ensureNameAvailable(topicGroupId, name);
    }

    return this.prisma.$transaction(
      dtos.map((dto) =>
        this.prisma.topic.create({
          data: {
            name: dto.name,
            description: dto.description,
            isPdp: dto.isPdp ?? false,
            content: toJsonValue(dto.content),
            topicGroupId,
          },
        }),
      ),
    );
  }

  async findAll(topicGroupId: string) {
    await this.ensureTopicGroupExists(topicGroupId);

    return this.prisma.topic.findMany({
      where: { topicGroupId },
      orderBy: [{ isPdp: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async findOne(id: string) {
    const topic = await this.prisma.topic.findUnique({ where: { id } });
    if (!topic) {
      throw new NotFoundException(`Topic ${id} not found`);
    }
    return topic;
  }

  async update(id: string, dto: UpdateTopicDto, caller: CatalogWriter) {
    const topic = await this.findOne(id);
    const currentGroup = await this.ensureTopicGroupExists(topic.topicGroupId);
    await assertDisciplineWriteAccess(
      this.prisma,
      currentGroup.disciplineId,
      caller,
    );

    const topicGroupId = dto.topicGroupId ?? topic.topicGroupId;
    const name = dto.name ?? topic.name;

    if (topicGroupId !== topic.topicGroupId) {
      const nextGroup = await this.ensureTopicGroupExists(topicGroupId);
      await assertDisciplineWriteAccess(
        this.prisma,
        nextGroup.disciplineId,
        caller,
      );
    }

    if (name !== topic.name || topicGroupId !== topic.topicGroupId) {
      await this.ensureNameAvailable(topicGroupId, name, id);
    }

    return this.prisma.topic.update({
      where: { id },
      data: {
        name: dto.name,
        description: dto.description,
        isPdp: dto.isPdp,
        topicGroupId: dto.topicGroupId,
        ...(dto.content !== undefined
          ? { content: toJsonValue(dto.content) }
          : {}),
      },
    });
  }

  async remove(id: string, caller: CatalogWriter) {
    const topic = await this.findOne(id);
    const topicGroup = await this.ensureTopicGroupExists(topic.topicGroupId);
    await assertDisciplineWriteAccess(
      this.prisma,
      topicGroup.disciplineId,
      caller,
    );
    await this.prisma.topic.delete({ where: { id } });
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

  private async ensureNameAvailable(
    topicGroupId: string,
    name: string,
    excludeId?: string,
  ) {
    const existing = await this.prisma.topic.findFirst({
      where: {
        topicGroupId,
        name,
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
    });
    if (existing) {
      throw new ConflictException(
        'Topic name already exists in this topic group',
      );
    }
  }
}
