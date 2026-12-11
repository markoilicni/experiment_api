# TopicGroup slug for canonical URLs

[Pull request #59](https://github.com/markoilicni/experiment_api/pull/59)

## Summary

- Adds globally unique `TopicGroup.slug` so catalog URLs can use `/topic-groups/:slug`.
- Create accepts optional `slug` (kebab-case); when omitted, slug is derived from the name.
- Update can change `slug` with uniqueness checks.
- Migration backfills existing rows as `topic-group-<id>`.
- Shared slug helpers live in `src/common/slug.ts` (reused by Topic.slug).

## Behavior

- Invalid slug shape → 400
- Duplicate slug → 409
- Slug exposed on all topic group responses
