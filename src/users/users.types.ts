import { Role } from '@prisma/client';

export type SafeUser = {
  id: string;
  username: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  role: Role;
  active: boolean;
  mustChangePassword: boolean;
  avatarUrl: string | null;
  managerId: string | null;
  pdpId: string | null;
  mainDisciplineId: string | null;
  mainDisciplineName: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type CreatedUser = SafeUser & {
  temporaryPassword: string;
};

export type TemporaryPasswordResult = {
  temporaryPassword: string;
};

export type PaginatedUsers = {
  data: SafeUser[];
  page: number;
  pageSize: number;
  total: number;
};

export const userMainDisciplineInclude = {
  disciplines: {
    where: { isMain: true },
    take: 1,
    include: {
      discipline: {
        select: { id: true, name: true },
      },
    },
  },
} as const;

type UserForSafeMapping = {
  id: string;
  username: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  role: Role;
  active: boolean;
  mustChangePassword: boolean;
  avatarUrl?: string | null;
  managerId: string | null;
  pdpId: string | null;
  createdAt: Date;
  updatedAt: Date;
  disciplines?: Array<{
    disciplineId: string;
    discipline: { id: string; name: string };
  }>;
};

export function toSafeUser(user: UserForSafeMapping): SafeUser {
  const main = user.disciplines?.[0];
  return {
    id: user.id,
    username: user.username,
    name: user.name,
    email: user.email,
    phone: user.phone,
    address: user.address,
    role: user.role,
    active: user.active,
    mustChangePassword: user.mustChangePassword,
    avatarUrl: user.avatarUrl ?? null,
    managerId: user.managerId,
    pdpId: user.pdpId,
    mainDisciplineId: main?.discipline.id ?? null,
    mainDisciplineName: main?.discipline.name ?? null,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
