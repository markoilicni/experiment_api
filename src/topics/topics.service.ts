import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { type CatalogWriter } from '../disciplines/assert-discipline-write-access.js';
import { assertTopicGroupWriteAccess } from '../disciplines/assert-topic-group-write-access.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateTopicDto } from './dto/create-topic.dto.js';
import { TopicContentDto } from './dto/topic-content.dto.js';
import { UpdateTopicDto } from './dto/update-topic.dto.js';
import {
  assertTopicContentIntegrity,
  normalizeTopicContentForStorage,
  presentTopicContent,
  type TopicContentPayload,
} from './topic-content-security.js';
import {
  contentTypeForKind,
  kindFromFileName,
  openTopicImageStream,
  saveTopicImageFile,
  topicImageEtag,
  topicImageExists,
  topicImageServeHeaders,
} from './topic-image-storage.js';
import { normalizeTopicSlug, slugifyTopicName } from './topic-slug.js';

function toJsonValue(
  content: TopicContentDto | TopicContentPayload | null | undefined,
): Prisma.InputJsonValue | typeof Prisma.DbNull | undefined {
  if (content === undefined) {
    return undefined;
  }
  if (content === null) {
    return Prisma.DbNull;
  }
  return content as unknown as Prisma.InputJsonValue;
}

/**
 * Normalizes Markdown image destinations to stored names and checks integrity.
 * @param content - Write payload, or undefined/null when content is omitted/cleared.
 * @param topicSlug - Slug that will be stored for this topic.
 */
function prepareTopicContent(
  content: TopicContentDto | null | undefined,
  topicSlug: string,
): TopicContentPayload | null | undefined {
  if (content === undefined || content === null) {
    return content;
  }
  const stored = normalizeTopicContentForStorage(content);
  assertTopicContentIntegrity(stored, topicSlug);
  return stored;
}

/**
 * Rewrites stored Markdown image names on a topic row for HTTP clients.
 * @param topic - Topic loaded from Prisma.
 */
function presentTopic<T extends { content: Prisma.JsonValue | null }>(
  topic: T,
): T {
  return {
    ...topic,
    content: presentTopicContent(topic.content) as T['content'],
  };
}

function touchesContentFlags(dto: UpdateTopicDto): boolean {
  return (
    dto.needsContentUpdate !== undefined || dto.contentUpdateNote !== undefined
  );
}

function touchesCatalogFields(dto: UpdateTopicDto): boolean {
  return (
    dto.name !== undefined ||
    dto.slug !== undefined ||
    dto.description !== undefined ||
    dto.level !== undefined ||
    dto.isPdp !== undefined ||
    dto.topicGroupId !== undefined ||
    dto.content !== undefined
  );
}

/**
 * Resolves create/update slug from an explicit value or from the topic name.
 * @param name - Topic display name used when slug is omitted.
 * @param slug - Optional client slug.
 * @returns Normalized kebab-case slug.
 */
function resolveTopicSlug(name: string, slug?: string): string {
  try {
    if (slug !== undefined && slug.trim().length > 0) {
      return normalizeTopicSlug(slug);
    }
    return normalizeTopicSlug(slugifyTopicName(name));
  } catch {
    throw new BadRequestException(
      'Slug must be lowercase kebab-case (letters, digits, hyphens)',
    );
  }
}

/**
 * When needsContentUpdate is false, contentUpdateNote is always null.
 * Future AI content jobs that successfully write `content` must also clear
 * both flags the same way (needsContentUpdate=false, contentUpdateNote=null).
 */
function resolveContentUpdateFlags(
  topic: { needsContentUpdate: boolean; contentUpdateNote: string | null },
  dto: UpdateTopicDto,
): { needsContentUpdate: boolean; contentUpdateNote: string | null } | null {
  if (!touchesContentFlags(dto)) {
    return null;
  }

  const needsContentUpdate =
    dto.needsContentUpdate !== undefined
      ? dto.needsContentUpdate
      : topic.needsContentUpdate;
  const contentUpdateNote =
    dto.contentUpdateNote !== undefined
      ? dto.contentUpdateNote
      : topic.contentUpdateNote;

  return {
    needsContentUpdate,
    contentUpdateNote: needsContentUpdate ? contentUpdateNote : null,
  };
}

@Injectable()
export class TopicsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    topicGroupId: string,
    dto: CreateTopicDto,
    caller: CatalogWriter,
  ) {
    await this.ensureTopicGroupExists(topicGroupId);
    await assertTopicGroupWriteAccess(this.prisma, topicGroupId, caller);
    await this.ensureNameAvailable(topicGroupId, dto.name);
    const slug = resolveTopicSlug(dto.name, dto.slug);
    await this.ensureSlugAvailable(slug);
    const content = prepareTopicContent(dto.content, slug);

    const created = await this.prisma.topic.create({
      data: {
        name: dto.name,
        slug,
        description: dto.description,
        level: dto.level,
        isPdp: dto.isPdp ?? false,
        content: toJsonValue(content),
        topicGroupId,
      },
    });
    return presentTopic(created);
  }

  async createBatch(
    topicGroupId: string,
    dtos: CreateTopicDto[],
    caller: CatalogWriter,
  ) {
    await this.ensureTopicGroupExists(topicGroupId);
    await assertTopicGroupWriteAccess(this.prisma, topicGroupId, caller);

    const names = dtos.map((dto) => dto.name);
    if (new Set(names).size !== names.length) {
      throw new ConflictException(
        'Topic name already exists in this topic group',
      );
    }

    for (const name of names) {
      await this.ensureNameAvailable(topicGroupId, name);
    }

    const slugs = dtos.map((dto) => resolveTopicSlug(dto.name, dto.slug));
    if (new Set(slugs).size !== slugs.length) {
      throw new ConflictException('Topic slug already exists');
    }
    for (const slug of slugs) {
      await this.ensureSlugAvailable(slug);
    }

    const contents = dtos.map((dto, index) =>
      prepareTopicContent(dto.content, slugs[index]),
    );

    const created = await this.prisma.$transaction(
      dtos.map((dto, index) =>
        this.prisma.topic.create({
          data: {
            name: dto.name,
            slug: slugs[index],
            description: dto.description,
            level: dto.level,
            isPdp: dto.isPdp ?? false,
            content: toJsonValue(contents[index]),
            topicGroupId,
          },
        }),
      ),
    );
    return created.map((topic) => presentTopic(topic));
  }

  async findAll(topicGroupId: string) {
    await this.ensureTopicGroupExists(topicGroupId);

    const topics = await this.prisma.topic.findMany({
      where: { topicGroupId },
      orderBy: [{ isPdp: 'desc' }, { createdAt: 'desc' }],
    });
    return topics.map((topic) => presentTopic(topic));
  }

  async findOne(id: string) {
    return presentTopic(await this.loadTopicById(id));
  }

  async findBySlug(slug: string) {
    const topic = await this.prisma.topic.findUnique({ where: { slug } });
    if (!topic) {
      throw new NotFoundException(`Topic slug ${slug} not found`);
    }
    return presentTopic(topic);
  }

  async update(id: string, dto: UpdateTopicDto, caller: CatalogWriter) {
    const topic = await this.loadTopicById(id);
    const flagPatch = resolveContentUpdateFlags(topic, dto);
    const catalogTouch = touchesCatalogFields(dto);

    if (
      flagPatch &&
      caller.role !== Role.SUPER &&
      caller.role !== Role.MANAGER
    ) {
      throw new ForbiddenException(
        'Only SUPER or MANAGER may set content update flags',
      );
    }

    if (caller.role === Role.MANAGER) {
      if (!flagPatch) {
        throw new BadRequestException(
          'Provide needsContentUpdate and/or contentUpdateNote',
        );
      }
      if (catalogTouch) {
        throw new ForbiddenException(
          'MANAGER may only set needsContentUpdate and contentUpdateNote',
        );
      }

      const updated = await this.prisma.topic.update({
        where: { id },
        data: flagPatch,
      });
      return presentTopic(updated);
    }

    await this.ensureTopicGroupExists(topic.topicGroupId);
    await assertTopicGroupWriteAccess(this.prisma, topic.topicGroupId, caller);

    const topicGroupId = dto.topicGroupId ?? topic.topicGroupId;
    const name = dto.name ?? topic.name;

    if (topicGroupId !== topic.topicGroupId) {
      await this.ensureTopicGroupExists(topicGroupId);
      await assertTopicGroupWriteAccess(this.prisma, topicGroupId, caller);
    }

    if (name !== topic.name || topicGroupId !== topic.topicGroupId) {
      await this.ensureNameAvailable(topicGroupId, name, id);
    }

    let slug: string | undefined;
    if (dto.slug !== undefined) {
      slug = resolveTopicSlug(name, dto.slug);
      if (slug !== topic.slug) {
        await this.ensureSlugAvailable(slug, id);
      }
    }

    const content = prepareTopicContent(dto.content, slug ?? topic.slug);

    const updated = await this.prisma.topic.update({
      where: { id },
      data: {
        name: dto.name,
        ...(slug !== undefined ? { slug } : {}),
        description: dto.description,
        level: dto.level,
        isPdp: dto.isPdp,
        topicGroupId: dto.topicGroupId,
        ...(dto.content !== undefined
          ? { content: toJsonValue(content) }
          : {}),
        ...flagPatch,
      },
    });
    return presentTopic(updated);
  }

  async remove(id: string, caller: CatalogWriter) {
    const topic = await this.loadTopicById(id);
    await this.ensureTopicGroupExists(topic.topicGroupId);
    await assertTopicGroupWriteAccess(this.prisma, topic.topicGroupId, caller);
    await this.prisma.topic.delete({ where: { id } });
  }

  async uploadImage(
    topicId: string,
    file: Express.Multer.File | undefined,
    caller: CatalogWriter,
  ) {
    if (!file?.buffer?.length) {
      throw new BadRequestException('Image file is required');
    }
    const topic = await this.loadTopicById(topicId);
    await assertTopicGroupWriteAccess(this.prisma, topic.topicGroupId, caller);
    return saveTopicImageFile(topic.slug, file.buffer);
  }

  async getImage(
    fileName: string,
    ifNoneMatch?: string,
  ): Promise<
    | {
        notModified: true;
        etag: string;
        headers: Record<string, string>;
      }
    | {
        notModified: false;
        etag: string;
        contentType: string;
        headers: Record<string, string>;
        stream: ReturnType<typeof openTopicImageStream>;
      }
  > {
    if (!topicImageExists(fileName)) {
      throw new NotFoundException(`Topic image ${fileName} not found`);
    }
    const contentType = contentTypeForKind(kindFromFileName(fileName));
    const headers = topicImageServeHeaders(contentType);
    const etag = await topicImageEtag(fileName);
    if (ifNoneMatch && ifNoneMatch === etag) {
      return { notModified: true, etag, headers };
    }
    return {
      notModified: false,
      etag,
      contentType,
      headers,
      stream: openTopicImageStream(fileName),
    };
  }

  private async loadTopicById(id: string) {
    const topic = await this.prisma.topic.findUnique({ where: { id } });
    if (!topic) {
      throw new NotFoundException(`Topic ${id} not found`);
    }
    return topic;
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

  private async ensureSlugAvailable(slug: string, excludeId?: string) {
    const existing = await this.prisma.topic.findFirst({
      where: {
        slug,
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
    });
    if (existing) {
      throw new ConflictException('Topic slug already exists');
    }
  }
}
