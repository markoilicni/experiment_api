# Shared topic catalog and curriculum links

[Pull request #48](https://github.com/markoilicni/experiment_api/pull/48)

## Summary

Implements issue #48 — replace the strict Discipline → TopicGroup tree with a **shared topic catalog** and per-discipline curriculum links. **`isPdp` for topic groups** lives on the **`DisciplineTopicGroup` join**, not on `TopicGroup`. Topics gain required **`level` (1–7)**; rare per-discipline hides use **`TopicDisciplineExclusion`**.

## Behavior

- Catalog topic groups: global unique name; create SUPER only; update/delete SUPER or PDP when the group is linked to one of their disciplines.
- Curriculum: link/unlink groups under a discipline with optional `maxLevel` and `isPdp`; list sorted `isPdp` desc.
- Effective topics for a discipline: linked group, `level <= maxLevel` (null = all), minus exclusions.
- User skill checks resolve “topic in assigned discipline” through that rule; removing a user–discipline assignment drops skills that are no longer effective elsewhere.
- Discipline delete conflicts while curriculum links remain (instead of owned topic groups).

## Endpoints

| Method | Path | Access |
| --- | --- | --- |
| POST/GET/PATCH/DELETE | `/api/v1/topic-groups` | Catalog (SUPER create; SUPER/PDP update/delete with link rules) |
| POST/GET | `/api/v1/disciplines/:disciplineId/topic-groups` | Link / list (SUPER, PDP own disciplines for writes) |
| PATCH/DELETE | `/api/v1/disciplines/:disciplineId/topic-groups/:topicGroupId` | Update link / unlink |
| POST/GET | `/api/v1/disciplines/:disciplineId/topic-exclusions` | Add / list exclusions |
| DELETE | `/api/v1/disciplines/:disciplineId/topic-exclusions/:topicId` | Remove exclusion |

Topic create/update require `level` 1–7. Topic `isPdp` stays on the catalog topic.

## Error cases

- 403 PDP writing catalog/curriculum outside linked or assigned disciplines
- 404 missing discipline, topic group, topic, link, or exclusion
- 409 name collisions; delete group with topics or links; duplicate link/exclusion; skill topic not effective for user
