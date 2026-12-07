# Topic needsContentUpdate and contentUpdateNote

[Pull request #46](https://github.com/markoilicni/experiment_api/pull/46)

## Summary

Implements issue #41 — topics carry `needsContentUpdate` (boolean, default `false`) and `contentUpdateNote` (string or null). SUPER and MANAGER may set or clear them on `PATCH /api/v1/topics/:id`. When `needsContentUpdate` is `false`, `contentUpdateNote` is normalized to `null`. Both fields appear on every topic response.

## Auth

| Role | Catalog fields (name, description, isPdp, topicGroupId, content) | Content-update flags |
| --- | --- | --- |
| SUPER | Yes | Yes |
| PDP | Own disciplines (existing) | No (403) |
| MANAGER | No (403) | Yes only |

## Future AI content job

When an AI content update successfully writes topic `content` (and related AI-filled fields), it must clear both `needsContentUpdate` and `contentUpdateNote` the same way a manual clear does. That job is not implemented here.

## Error cases

- 403 if PDP sets the flags, or MANAGER sends catalog fields
- 400 if MANAGER PATCHes without either flag field
- Existing 403/404/409 for catalog writes unchanged
