import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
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

  async create(topicGroupId: string, dto: CreateTopicDto) {
    await this.ensureTopicGroupExists(topicGroupId);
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

  async createBatch(topicGroupId: string, dtos: CreateTopicDto[]) {
    await this.ensureTopicGroupExists(topicGroupId);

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

  async update(id: string, dto: UpdateTopicDto) {
    const topic = await this.findOne(id);
    const topicGroupId = dto.topicGroupId ?? topic.topicGroupId;
    const name = dto.name ?? topic.name;

    if (topicGroupId !== topic.topicGroupId) {
      await this.ensureTopicGroupExists(topicGroupId);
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

  async remove(id: string) {
    await this.findOne(id);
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
