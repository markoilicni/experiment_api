# Topic content

Documented shape for `Topic.content` (Prisma `Json?`). Runtime validation in `TopicContentDto` still accepts the previous fields until that validator is updated to this shape.

| File | Purpose |
| --- | --- |
| [schema.json](./schema.json) | JSON Schema for prompts and validators |
| [example.json](./example.json) | Filled example (Closures) |
| [prompt-single-topic.md](./prompt-single-topic.md) | LLM API template for one topic |
| [prompt-batch-topics.md](./prompt-batch-topics.md) | Approach 3 agent template for a topic list |

## Fields

- `summary` — short plain-text preview for lists and cards (one or two sentences, no Markdown)
- `markdown` — the lesson body (see Markdown instructions below)
- `resources` — `{ title, url, why? }` primary links, stored separately so they can be shown without parsing Markdown
- `images` — optional `{ name, alt? }[]` for files uploaded via `POST /api/v1/topics/:topicId/images`. Markdown may embed `![alt](/api/v1/assets/topics/{name})`. Upload does not auto-edit this list.

## Markdown instructions

1. Use GitHub-flavored Markdown only. No raw HTML, no front matter, and no fence around the whole document.
2. Start with `## Overview`: 2–4 sentences on what the topic is and why it matters.
3. Then one `##` heading per section, in teaching order. Write short paragraphs. Use `-` lists only for real enumerations.
4. Put code next to the idea it explains, as a fenced block with a language tag (` ```javascript `). Add a one-line caption as a sentence before the fence when the example is not obvious. Omit code when it does not help.
5. End with `## Key takeaways` as a short bullet list, then `## Common misconceptions` as a short bullet list. Do not repeat the overview.
6. Do not add a Resources section and do not invent URLs in the Markdown. Links belong only in `resources`.
7. Audience is mid-level developers. Concise, concrete, no marketing tone.
8. Use `##` for sections and `###` only for a necessary subsection. Do not use `#`.
