# Public unauthenticated catalog GETs

[Pull request #62](https://github.com/markoilicni/experiment_api/pull/62)

## Summary

- Makes topic-group and topic catalog reads public (no JWT) for SPA/SSR catalog pages.
- Adds `GET /api/v1/topic-groups/by-slug/:slug` and `GET /api/v1/topics/by-slug/:slug`.
- Existing list/get-by-id topic and topic-group GETs are also public.

## Public fields

- Topic groups: full row (`id`, `name`, `slug`, `description`, timestamps).
- Topics: full row including `content` JSON, flags, and timestamps.

## Still authenticated

- Create / update / delete for topic groups and topics
- Topic image upload (`POST .../images`)
- Comments and all other non-catalog writes
