# Topic image upload and long-cache serve

[Pull request #61](https://github.com/markoilicni/experiment_api/pull/61)

## Summary

- Uploads SVG/PNG/JPEG topic images to `assets/topics/` as `{slug}-{n}.{ext}`.
- `POST /api/v1/topics/:topicId/images` (JWT; SUPER or PDP with write access) returns `{ name, url, contentType, size }` and does not mutate `Topic.content`.
- `GET /api/v1/assets/topics/:fileName` is public, with long `Cache-Control` and ETag / `304`.
- Docs schema/README/prompts document optional `content.images`.

## Errors

- Wrong type or oversize → 400
- Missing file / topic → 404
- PDP without write access → 403
