# Allow HTML and JavaScript inside Markdown code

[Pull request #69](https://github.com/markoilicni/experiment_api/pull/69)

## Summary

- Topic markdown may include HTML or JavaScript when it is inside a closed fenced block or inline code span.
- Raw HTML outside properly closed code is still rejected on create, batch create, PATCH, and topic import.
- Unclosed fences or inline spans are not treated as code.

## Behavior

- Callers can store lesson examples such as fenced `html` or `javascript` blocks.
- The API still does not sanitize and save.
- Markdown links and resource URLs remain https-only.

## Endpoints

- `POST /api/v1/topic-groups/:topicGroupId/topics`
- `POST /api/v1/topic-groups/:topicGroupId/topics/batch`
- `PATCH /api/v1/topics/:id`

## Errors

- Raw HTML outside closed Markdown code → 400
