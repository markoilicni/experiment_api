# Import topics and store Markdown image names

[Pull request #67](https://github.com/markoilicni/experiment_api/pull/67)

## Summary

- Adds `npm run import:topics` to create catalog topics in a topic group from JSON, optionally attach `{slug}.json` lesson files, and copy local Markdown images into `assets/topics/` as `{slug}-{n}.{ext}`.
- Stored `content.markdown` keeps image embeds as those file names. Writes also accept a relative or absolute API asset URL and persist only the name.
- Topic GET/create/PATCH responses rewrite stored names to `{PUBLIC_API_ORIGIN}/api/v1/assets/topics/{name}` so browsers load images from the API origin.

## Behavior

- `--topic-group-slug` selects the group. `--topic-data-dir` is optional. The API server does not need to be running.
- Incomplete or duplicate catalog rows are skipped. An existing topic in the target group is reused so a later run can attach content.
- Missing `{slug}.json` leaves content unchanged. Invalid lesson JSON or a missing local image is not written.
- Default `PUBLIC_API_ORIGIN` is `http://localhost:3000` (or `http://localhost:$PORT`).

## Endpoints

- `GET /api/v1/topic-groups/:topicGroupId/topics`
- `GET /api/v1/topics/:id`
- `GET /api/v1/topics/by-slug/:slug`
- Create and PATCH topic responses that include `content`

## Errors

- Unknown topic group slug, unreadable catalog JSON, or any skipped row → CLI exit 1
- Create/PATCH still return 400 for unsafe content, foreign image names, or missing uploaded files
