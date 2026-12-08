import { describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  findEffectiveDisciplineIdsForTopic,
  topicMatchesLink,
} from './curriculum-visibility.js';

describe('curriculum-visibility', () => {
  describe('topicMatchesLink', () => {
    it('matches when group aligns and level is within maxLevel', () => {
      expect(
        topicMatchesLink(
          { id: 't1', level: 4, topicGroupId: 'tg-1' },
          { topicGroupId: 'tg-1', maxLevel: 4 },
        ),
      ).toBe(true);
    });

    it('rejects when level exceeds maxLevel', () => {
      expect(
        topicMatchesLink(
          { id: 't1', level: 5, topicGroupId: 'tg-1' },
          { topicGroupId: 'tg-1', maxLevel: 4 },
        ),
      ).toBe(false);
    });

    it('allows all levels when maxLevel is null', () => {
      expect(
        topicMatchesLink(
          { id: 't1', level: 7, topicGroupId: 'tg-1' },
          { topicGroupId: 'tg-1', maxLevel: null },
        ),
      ).toBe(true);
    });
  });

  describe('findEffectiveDisciplineIdsForTopic', () => {
    it('filters by link, level, and exclusions', async () => {
      const findLinks = vi.fn().mockResolvedValue([
        { disciplineId: 'disc-1', topicGroupId: 'tg-1', maxLevel: 4 },
        { disciplineId: 'disc-2', topicGroupId: 'tg-1', maxLevel: null },
        { disciplineId: 'disc-3', topicGroupId: 'tg-1', maxLevel: 2 },
      ]);
      const findExclusions = vi
        .fn()
        .mockResolvedValue([{ disciplineId: 'disc-2', topicId: 't1' }]);

      const prisma = {
        disciplineTopicGroup: { findMany: findLinks },
        topicDisciplineExclusion: { findMany: findExclusions },
      } as unknown as PrismaService;

      const result = await findEffectiveDisciplineIdsForTopic(
        prisma,
        { id: 't1', level: 3, topicGroupId: 'tg-1' },
        ['disc-1', 'disc-2', 'disc-3'],
      );

      expect(result).toEqual(['disc-1']);
    });
  });
});
