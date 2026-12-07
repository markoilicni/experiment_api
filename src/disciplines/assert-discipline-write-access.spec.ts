import { ForbiddenException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { assertDisciplineWriteAccess } from './assert-discipline-write-access.js';

describe('assertDisciplineWriteAccess', () => {
  const findUnique = vi.fn();
  const prisma = {
    userDiscipline: { findUnique },
  } as unknown as PrismaService;

  beforeEach(() => {
    findUnique.mockReset();
  });

  it('allows SUPER without checking assignments', async () => {
    await assertDisciplineWriteAccess(prisma, 'disc-1', {
      id: 'super-1',
      role: Role.SUPER,
    });
    expect(findUnique).not.toHaveBeenCalled();
  });

  it('allows PDP when the discipline is assigned', async () => {
    findUnique.mockResolvedValue({ id: 'ud-1' });

    await assertDisciplineWriteAccess(prisma, 'disc-1', {
      id: 'pdp-1',
      role: Role.PDP,
    });

    expect(findUnique).toHaveBeenCalledWith({
      where: {
        userId_disciplineId: { userId: 'pdp-1', disciplineId: 'disc-1' },
      },
    });
  });

  it('forbids PDP when the discipline is not assigned', async () => {
    findUnique.mockResolvedValue(null);

    await expect(
      assertDisciplineWriteAccess(prisma, 'disc-2', {
        id: 'pdp-1',
        role: Role.PDP,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('forbids non-SUPER non-PDP roles', async () => {
    await expect(
      assertDisciplineWriteAccess(prisma, 'disc-1', {
        id: 'mgr-1',
        role: Role.MANAGER,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(findUnique).not.toHaveBeenCalled();
  });
});
