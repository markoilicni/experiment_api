# Add Topic CRUD with content JSON, isPdp, and batch create

[Pull request #40](https://github.com/markoilicni/experiment_api/pull/40)

## Summary

Implements issue #33 — Topic CRUD under topic groups, with optional structured `content` JSON, `isPdp`, unique names per group, and transactional batch create.

## Fields

| Field | Required | Default | Notes |
| --- | --- | --- | --- |
| `name` | yes | — | Unique inside the topic group |
| `description` | no | `null` | Optional string |
| `isPdp` | no | `false` | Same pattern as topic groups |
| `topicGroupId` | yes on create | — | From path (or PATCH to move) |
| `content` | no | `null` | Prisma `Json?` object — shape refined in #41 (intro, subtopics, codeExamples, keyTakeaways, interviewMisconceptions, resources) |

## Endpoints

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| POST | `/api/v1/topic-groups/:topicGroupId/topics` | SUPER | Create one topic |
| POST | `/api/v1/topic-groups/:topicGroupId/topics/batch` | SUPER | Create many topics in one transaction |
| GET | `/api/v1/topic-groups/:topicGroupId/topics` | Any logged-in | List; `isPdp` desc, then `createdAt` desc |
| GET | `/api/v1/topics/:id` | Any logged-in | Get by id |
| PATCH | `/api/v1/topics/:id` | SUPER | Update fields / move group / set or clear `content` |
| DELETE | `/api/v1/topics/:id` | SUPER | Delete topic (cascades skill rows) |

## Error cases

- 404 if the topic or topic group does not exist
- 409 if `name` collides in the topic group, or within a batch
