# PDP write access for topic groups and topics in own disciplines

[Pull request #44](https://github.com/markoilicni/experiment_api/pull/44)

## Summary

Implements issue #34 — role **PDP** may create, update, and delete **topic groups** and **topics** only for disciplines assigned to that PDP user (same association as `GET /api/v1/users/:userId/disciplines`). SUPER keeps full catalog write access. Writes outside a PDP’s disciplines return 403.

## Behavior

- “Own disciplines” = rows in `UserDiscipline` for the caller’s user id.
- Topic group writes check the path/current (and target, when moving) `disciplineId`.
- Topic writes resolve the topic group’s `disciplineId` (and the destination group when moving).
- Discipline entity CRUD and user–discipline assignment rules are unchanged.

## Endpoints

| Method | Path | Access |
| --- | --- | --- |
| POST | `/api/v1/disciplines/:disciplineId/topic-groups` | SUPER, PDP (own disciplines) |
| PATCH | `/api/v1/topic-groups/:id` | SUPER, PDP (own disciplines) |
| DELETE | `/api/v1/topic-groups/:id` | SUPER, PDP (own disciplines) |
| POST | `/api/v1/topic-groups/:topicGroupId/topics` | SUPER, PDP (own disciplines) |
| POST | `/api/v1/topic-groups/:topicGroupId/topics/batch` | SUPER, PDP (own disciplines) |
| PATCH | `/api/v1/topics/:id` | SUPER, PDP (own disciplines) |
| DELETE | `/api/v1/topics/:id` | SUPER, PDP (own disciplines) |

Reads remain any logged-in role.

## Error cases

- 403 if PDP writes outside their assigned disciplines (or moves into one they do not own)
- 404 if the discipline, topic group, or topic does not exist
- 409 on name collisions / topic group delete with topics (unchanged)
