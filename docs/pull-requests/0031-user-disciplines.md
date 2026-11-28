# Associate users with disciplines and mark one as main

[Pull request #31](https://github.com/markoilicni/experiment_api/pull/31)

## Summary

Implements issue #6 — users can be assigned many disciplines, with exactly one marked as main.

Also restores the `User.active` column that was dropped when the PDP migration redefined the `User` table, so fresh `prisma migrate deploy` matches the Prisma schema again.

## Behavior

- The pair `userId` + `disciplineId` is unique.
- The first discipline assigned to a user becomes main (`isMain: true`).
- Setting another assigned discipline as main clears the previous main flag.
- The current main assignment cannot be removed until another of that user's disciplines is marked main (409).
- `DELETE /api/v1/disciplines/:id` returns 409 while any user is still assigned to that discipline.

## Endpoints

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/v1/users/:userId/disciplines` | That user, SUPER, MANAGER | List assignments (includes nested discipline) |
| POST | `/api/v1/users/:userId/disciplines` | SUPER, MANAGER | Assign a discipline (`{ disciplineId }`) |
| PATCH | `/api/v1/users/:userId/disciplines/:disciplineId` | SUPER, MANAGER | Set main (`{ isMain: true }`) |
| DELETE | `/api/v1/users/:userId/disciplines/:disciplineId` | SUPER, MANAGER | Remove a non-main assignment |

JWT required. Prefix `/api/v1`. Documented in Swagger under `user-disciplines`.

## Error cases

- 404 if the user or discipline does not exist, or the assignment is missing on PATCH/DELETE.
- 409 if the discipline is already assigned to that user.
- 409 when deleting the main assignment.
- 409 when deleting a discipline that still has user assignments.
- 403 when a non-owner USER/PDP reads another user's list, or when USER/PDP try to assign/remove/set main.
