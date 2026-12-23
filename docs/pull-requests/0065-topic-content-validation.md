# Secure Topic.content validation on create/PATCH

[Pull request #65](https://github.com/markoilicni/experiment_api/pull/65)

## Summary

- Aligns `TopicContentDto` with the documented content JSON: `summary`, `markdown`, `resources[]`, optional `images[]`.
- Create, batch create, and PATCH reject oversized, non-https, raw-HTML, and unsafe image payloads with 400.
- Shared helpers live in `src/topics/topic-content-security.ts`.

## Behavior

- Callers send the documented content JSON.
- The API rejects bad content and does not sanitize-and-save.
- Image names must belong to the topic slug and already exist as uploaded assets.
- Markdown images must use `/api/v1/assets/topics/{name}` and appear in `images[]`.
- Markdown links and resource URLs must be `https`.

## Endpoints

- `POST /api/v1/topic-groups/:topicGroupId/topics`
- `POST /api/v1/topic-groups/:topicGroupId/topics/batch`
- `PATCH /api/v1/topics/:id`

## Errors

- Size, URL, HTML, array, or image-name DTO failures → 400
- Cross-topic names, missing files, unsafe Markdown embeds/links → 400
