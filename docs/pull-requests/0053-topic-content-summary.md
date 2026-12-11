# Document Markdown topic content with summary

[Pull request #53](https://github.com/markoilicni/experiment_api/pull/53)

## Summary

- Documents `Topic.content` as `summary`, `markdown`, and `resources`.
- `summary` is a short plain-text preview for lists and cards.
- `markdown` holds the lesson, including fenced code examples, with a fixed heading structure.
- `resources` stay a separate list so they can be shown without parsing Markdown.
- Updates schema, example, README instructions, and generation prompts.

## Behavior

- This change updates documentation only.
- Stored content and `TopicContentDto` are unchanged until a later implementation.
