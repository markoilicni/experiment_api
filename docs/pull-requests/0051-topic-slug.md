# Topic slug for Testing API bridge

[Pull request #51](https://github.com/markoilicni/experiment_api/pull/51)

## Summary

- Adds globally unique `Topic.slug` (AD-14) so the Testing API can link questions by tag without FKs into Learning.
- Create accepts optional `slug` (kebab-case); when omitted, slug is derived from the topic name.
- Update can change `slug` with uniqueness checks.
- Migration backfills existing rows as `topic-<id>`.

## Behavior

- Invalid slug shape → 400
- Duplicate slug → 409
- Slug exposed on all topic responses
