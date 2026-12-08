import { PrismaService } from '../prisma/prisma.service.js';

export type TopicForCurriculum = {
  id: string;
  level: number;
  topicGroupId: string;
};

/**
 * A topic is effective in a discipline when its group is linked, its level is
 * within maxLevel (null maxLevel = all levels), and it is not excluded.
 */
export function topicMatchesLink(
  topic: TopicForCurriculum,
  link: { topicGroupId: string; maxLevel: number | null },
): boolean {
  if (topic.topicGroupId !== link.topicGroupId) {
    return false;
  }
  if (link.maxLevel != null && topic.level > link.maxLevel) {
    return false;
  }
  return true;
}

export async function findEffectiveDisciplineIdsForTopic(
  prisma: PrismaService,
  topic: TopicForCurriculum,
  candidateDisciplineIds: string[],
): Promise<string[]> {
  if (candidateDisciplineIds.length === 0) {
    return [];
  }

  const [links, exclusions] = await Promise.all([
    prisma.disciplineTopicGroup.findMany({
      where: {
        disciplineId: { in: candidateDisciplineIds },
        topicGroupId: topic.topicGroupId,
      },
    }),
    prisma.topicDisciplineExclusion.findMany({
      where: {
        topicId: topic.id,
        disciplineId: { in: candidateDisciplineIds },
      },
    }),
  ]);

  const excluded = new Set(exclusions.map((row) => row.disciplineId));

  return links
    .filter(
      (link) =>
        !excluded.has(link.disciplineId) && topicMatchesLink(topic, link),
    )
    .map((link) => link.disciplineId);
}

export async function isTopicEffectiveInDiscipline(
  prisma: PrismaService,
  topic: TopicForCurriculum,
  disciplineId: string,
): Promise<boolean> {
  const ids = await findEffectiveDisciplineIdsForTopic(prisma, topic, [
    disciplineId,
  ]);
  return ids.length > 0;
}
