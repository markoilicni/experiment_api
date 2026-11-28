# Check and uncheck topic skills for a user

[Pull request #38](https://github.com/markoilicni/experiment_api/pull/38)

## Summary

Implements issue #8 — a checked topic means the user has that skill. Rows are created only when checked and deleted when unchecked.

## Behavior

- `UserTopic` stores `userId`, `topicId`, and `checked` (always true while the row exists).
- The topic must belong to a discipline assigned to the user (otherwise 409).
- The subject user may check/uncheck only while that user-discipline assignment is unlocked.
- SUPER and MANAGER may check/uncheck even when locked.
- Removing a discipline assignment deletes that user's skill rows for topics in that discipline.
- Deleting a topic cascades to skill rows for that topic.

## Endpoints

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/v1/users/:userId/topics` | That user, SUPER, MANAGER | List checked skills; optional `disciplineId` |
| PUT | `/api/v1/users/:userId/topics/:topicId` | Subject (unlocked) or SUPER/MANAGER | Body `{ checked: boolean }` |

## Error cases

- 404 if the user or topic does not exist.
- 409 if the topic is not in an assigned discipline.
- 403 if the subject user changes a skill while locked, or another USER/PDP tries to change someone else's skills.
