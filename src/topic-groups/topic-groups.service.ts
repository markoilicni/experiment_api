import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { normalizeSlug, slugifyName } from '../common/slug.js';
import {
  type CatalogWriter,
} from '../disciplines/assert-discipline-write-access.js';
import { assertTopicGroupWriteAccess } from '../disciplines/assert-topic-group-write-access.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateTopicGroupDto } from './dto/create-topic-group.dto.js';
import { UpdateTopicGroupDto } from './dto/update-topic-group.dto.js';

/**
 * Resolves create/update slug from an explicit value or from the group name.
 * @param name - Topic group display name used when slug is omitted.
 * @param slug - Optional client slug.
 * @returns Normalized kebab-case slug.
 */
function resolveTopicGroupSlug(name: string, slug?: string): string {
  try {
    if (slug !== undefined && slug.trim().length > 0) {
      return normalizeSlug(slug);
    }
    return normalizeSlug(slugifyName(name));
  } catch {
    throw new BadRequestException(
      'Slug must be lowercase kebab-case (letters, digits, hyphens)',
    );
  }
}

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
    const slug = resolveTopicGroupSlug(dto.name, dto.slug);
    await this.ensureSlugAvailable(slug);

    return this.prisma.topicGroup.create({
      data: {
        name: dto.name,
        slug,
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

  async findBySlug(slug: string) {
    const topicGroup = await this.prisma.topicGroup.findUnique({
      where: { slug },
    });
    if (!topicGroup) {
      throw new NotFoundException(`Topic group slug ${slug} not found`);
    }
    return topicGroup;
  }

  async update(id: string, dto: UpdateTopicGroupDto, caller: CatalogWriter) {
    const topicGroup = await this.findOne(id);
    await assertTopicGroupWriteAccess(this.prisma, id, caller);

    if (dto.name !== undefined) {
      await this.ensureNameAvailable(dto.name, id);
    }

    let slug: string | undefined;
    if (dto.slug !== undefined) {
      const name = dto.name ?? topicGroup.name;
      slug = resolveTopicGroupSlug(name, dto.slug);
      if (slug !== topicGroup.slug) {
        await this.ensureSlugAvailable(slug, id);
      }
    }

    return this.prisma.topicGroup.update({
      where: { id },
      data: {
        name: dto.name,
        ...(slug !== undefined ? { slug } : {}),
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

  private async ensureSlugAvailable(slug: string, excludeId?: string) {
    const existing = await this.prisma.topicGroup.findFirst({
      where: {
        slug,
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
    });
    if (existing) {
      throw new ConflictException('Topic group slug already exists');
    }
  }
}
