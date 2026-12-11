# Upload user avatar

[Pull request #60](https://github.com/markoilicni/experiment_api/pull/60)

## Summary

- Stores avatar files on local disk under `uploads/avatars/` via a small storage helper (JPEG/PNG, 2 MB, magic-byte check).
- Adds optional `User.avatarUrl` (null until upload); included on safe user responses and login summary.
- `POST /api/v1/users/:id/avatar` and `DELETE` require JWT (self or SUPER).
- `GET /api/v1/users/:id/avatar` is public (no JWT) for `<img>` tags.

## Endpoints

- `POST /api/v1/users/:id/avatar` — multipart field `file`
- `GET /api/v1/users/:id/avatar` — image bytes
- `DELETE /api/v1/users/:id/avatar` — clear file and `avatarUrl`

## Errors

- Non-JPEG/PNG or oversize → 400
- Missing avatar on GET → 404
- Caller is neither the user nor SUPER → 403
