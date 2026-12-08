import { ForbiddenException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CatalogWriter } from './assert-discipline-write-access.js';

/**
 * SUPER may write any catalog topic group. PDP may write a topic group only
 * when it is linked to at least one of their assigned disciplines.
 */
export async function assertTopicGroupWriteAccess(
  prisma: PrismaService,
  topicGroupId: string,
  caller: CatalogWriter,
): Promise<void> {
  if (caller.role === Role.SUPER) {
    return;
  }

  if (caller.role !== Role.PDP) {
    throw new ForbiddenException('Cannot write this catalog resource');
  }

  const link = await prisma.disciplineTopicGroup.findFirst({
    where: {
      topicGroupId,
      discipline: {
        users: {
          some: { userId: caller.id },
        },
      },
    },
  });

  if (!link) {
    throw new ForbiddenException(
      'Cannot write topic groups or topics outside your disciplines',
    );
  }
}
