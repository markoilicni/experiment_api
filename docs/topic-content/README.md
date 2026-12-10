# Topic content

Canonical shape for `Topic.content` (Prisma `Json?`), validated by Nest `TopicContentDto`.

| File | Purpose |
| --- | --- |
| [schema.json](./schema.json) | JSON Schema for prompts and validators |
| [example.json](./example.json) | Filled example (Closures) |
| [prompt-single-topic.md](./prompt-single-topic.md) | LLM API template for one topic |
| [prompt-batch-topics.md](./prompt-batch-topics.md) | Approach 3 agent template for a topic list |

## Fields

- `summary` — short plain-text preview for lists and cards (one or two sentences, no Markdown)
- `intro` — brief what/why
- `subtopics` — `{ title, points[] }` outline
- `codeExamples` — optional; `[]` when N/A
- `keyTakeaways` — durable bullets
- `interviewMisconceptions` — learner mistakes / interview traps
- `resources` — `{ title, url, why? }` primary links
