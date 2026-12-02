# Redefine topic content schema and fill templates

[Pull request #41](https://github.com/markoilicni/experiment_api/pull/41)

## Summary

Updates `Topic.content` to a clearer learning shape and adds shared schema plus prompt templates for single-topic LLM fills and approach-3 batch agent fills.

## Content shape

```json
{
  "intro": "string",
  "subtopics": [{ "title": "string", "points": ["string"] }],
  "codeExamples": [{ "language": "string", "code": "string", "caption": "string?" }],
  "keyTakeaways": ["string"],
  "interviewMisconceptions": ["string"],
  "resources": [{ "title": "string", "url": "string", "why": "string?" }]
}
```

Replaces `mustKnow`, `interviewTraps`, and `recommendations`. No DB migration (`content` remains `Json?`).

## Docs

- `docs/topic-content/schema.json`
- `docs/topic-content/example.json`
- `docs/topic-content/prompt-single-topic.md`
- `docs/topic-content/prompt-batch-topics.md`
