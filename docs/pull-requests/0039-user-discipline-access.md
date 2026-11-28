# User-discipline access for MANAGER/PDP and mainDiscipline on users

[Pull request #39](https://github.com/markoilicni/experiment_api/pull/39)

## Summary

Implements issue #35 — tighten who may view and manage user–discipline assignments, and expose each user’s main discipline on user list/get responses.

## Access

### View (`GET /api/v1/users/:userId/disciplines`)

- Subject user: own list
- SUPER: any user
- MANAGER: themselves and users in their manager tree
- PDP: themselves and users whose `pdpId` is that PDP

### Add / remove / set main (and lock on the same PATCH)

- SUPER: any user
- MANAGER: themselves and users in their manager tree
- PDP: themselves and users whose `pdpId` is that PDP
- USER: cannot assign or change assignments (may still read own list)

## Main discipline on user resources

`GET /api/v1/users` and `GET /api/v1/users/:id` (and other safe user shapes via `toSafeUser`) include:

- `mainDisciplineId` — string or null
- `mainDisciplineName` — string or null

Null when the user has no main discipline assignment yet.
