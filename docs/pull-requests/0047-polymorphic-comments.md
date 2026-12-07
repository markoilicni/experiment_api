# Polymorphic comments (topics first)

[Pull request #47](https://github.com/markoilicni/experiment_api/pull/47)

## Summary

Implements issue #42 — polymorphic `Comment` rows attach to entities via `entityType` + `entityId`. First supported type is `TOPIC`. Any logged-in role may list, create, and reply; authors may edit; authors may soft-delete leaves; SUPER/MANAGER may soft-delete any comment (hides the subtree on list).

## Model

| Field | Notes |
| --- | --- |
| `body` | Required string |
| `authorId` | → User |
| `entityType` | Enum starting with `TOPIC` |
| `entityId` | Target entity id |
| `parentCommentId` | Optional reply parent |
| `deletedAt` | Soft delete |
| `adminDeleted` | True when SUPER/MANAGER soft-deleted (list hides subtree) |

## Endpoints

| Method | Path | Access |
| --- | --- | --- |
| GET | `/api/v1/comments?entityType=&entityId=` | Any logged-in |
| POST | `/api/v1/comments` | Any logged-in |
| PATCH | `/api/v1/comments/:id` | Author only |
| DELETE | `/api/v1/comments/:id` | Author (leaf) or SUPER/MANAGER |

## Error cases

- 404 if the topic, comment, or parent (on same entity) is missing / already soft-deleted (edit/delete)
- 409 if replying to a deleted parent, or author deletes a comment with live replies
- 403 if a non-author edits/deletes
