# Lock or unlock a user's discipline

[Pull request #37](https://github.com/markoilicni/experiment_api/pull/37)

## Summary

Implements issue #7 — each user-discipline assignment has a `locked` flag that controls whether the subject user may check or uncheck topic skills in that discipline.

## Behavior

- New assignments start `locked: true`.
- `locked: true` — the user cannot check or uncheck topic skills in that discipline (enforced by the topic skill issue).
- `locked: false` — the user may check or uncheck every topic skill in that discipline.
- SUPER and MANAGER may change the flag. The subject user may read it via the existing list endpoint.
- PATCH still accepts `isMain: true` from issue #6; send `isMain` and/or `locked` (at least one required).

## Endpoints

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| PATCH | `/api/v1/users/:userId/disciplines/:disciplineId` | SUPER, MANAGER | Set `locked` and/or `isMain` |
| GET | `/api/v1/users/:userId/disciplines` | That user, SUPER, MANAGER | List includes `locked` |

## Error cases

- 404 if the user is not assigned to that discipline (or user/discipline missing).
- 400 if the PATCH body omits both `isMain` and `locked`.
- 403 when USER/PDP try to change the flag.
