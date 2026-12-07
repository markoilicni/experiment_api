import { ForbiddenException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';

export type CatalogWriter = { id: string; role: Role };

/**
 * SUPER may write any discipline catalog. PDP may write only disciplines
 * assigned to that user. Other roles are rejected (RolesGuard should already
 * limit writes to SUPER/PDP).
 */
export async function assertDisciplineWriteAccess(
  prisma: PrismaService,
  disciplineId: string,
  caller: CatalogWriter,
): Promise<void> {
  if (caller.role === Role.SUPER) {
    return;
  }

  if (caller.role !== Role.PDP) {
    throw new ForbiddenException('Cannot write this catalog resource');
  }

  const assignment = await prisma.userDiscipline.findUnique({
    where: {
      userId_disciplineId: {
        userId: caller.id,
        disciplineId,
      },
    },
  });

  if (!assignment) {
    throw new ForbiddenException(
      'Cannot write topic groups or topics outside your disciplines',
    );
  }
}
