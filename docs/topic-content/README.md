# Topic content

Documented shape for `Topic.content` (Prisma `Json?`). Runtime validation in `TopicContentDto` matches this shape.

| File | Purpose |
| --- | --- |
| [schema.json](./schema.json) | JSON Schema for prompts and validators |
| [example.json](./example.json) | Filled example (Closures) |
| [prompt-single-topic.md](./prompt-single-topic.md) | LLM API template for one topic |
| [prompt-batch-topics.md](./prompt-batch-topics.md) | Approach 3 agent template for a topic list |
| [prompt-cli-fill.md](./prompt-cli-fill.md) | Local `generate:topics` agent instructions |

## Fields

- `summary` — short plain-text preview for lists and cards (one or two sentences, no Markdown)
- `markdown` — the lesson body (see Markdown instructions below)
- `resources` — `{ title, url, why? }` primary links, stored separately so they can be shown without parsing Markdown
- `images` — optional `{ name, alt? }[]` for files uploaded via `POST /api/v1/topics/:topicId/images`. Stored Markdown embeds `![alt]({name})` with the `{slug}-{n}` file name. Topic GET responses rewrite those names to `{PUBLIC_API_ORIGIN}/api/v1/assets/topics/{name}`. Upload does not auto-edit this list.

## API enforcement

Create and PATCH reject bad `content` with 400. The API does not sanitize and save.

- `summary` max 500 characters; `markdown` max 100000 characters
- Raw HTML in `markdown` is rejected unless it is inside a closed fenced block or inline code span
- `resources`: at most 20 items; `title` max 200; `why` max 500; `url` must be `https`
- Inline Markdown links must be `https`; stored Markdown images must be the `{slug}-{n}` file name
- Writes also accept `/api/v1/assets/topics/{name}` or an absolute API asset URL and store only the file name
- Topic GET rewrites stored names to `{PUBLIC_API_ORIGIN}/api/v1/assets/topics/{name}`
- `images`: at most 50; `name` must match `{slug}-{n}.svg|png|jpg`, belong to this topic, and already exist as an uploaded asset; `alt` max 200
- Markdown image names must also appear in `images[]`

## Markdown instructions

1. Write like a senior colleague explaining to a peer: concrete, direct, and practical. Audience is mid-level developers. Concise; no marketing fluff.
2. Use GitHub-flavored Markdown only. No raw HTML, no front matter, and no fence around the whole document.
3. Start with `## Overview`: 2–4 sentences on what the topic is and why it matters.
4. Then one `##` heading per section, in teaching order. Write short paragraphs. Use `-` lists only for real enumerations.
5. Put code next to the idea it explains, as a fenced block with a language tag (` ```javascript `). Add a one-line caption as a sentence before the fence when the example is not obvious. Omit code when it does not help.
6. If a drawing teaches better than a long wall of prose, create a simple teaching SVG (not decorative art), upload it as a topic image, add `{ name, alt? }` to `images`, and embed it with `![Clear alt text]({name})` using the stored `{slug}-{n}` file name. Topic GET rewrites that name to the public API URL. Do not paste raw SVG or HTML into markdown. Do not invent filenames.
7. Reliable, relevant primary sources (MDN, language/specs, official docs) may appear as markdown links with clear credit in the lesson body when you actually rely on them. Never invent URLs. Do not add a `## Resources` section in markdown; keep the curated list in the `resources` array (include the same sources there too).
8. End with `## Key takeaways` as a short bullet list, then `## Common misconceptions` as a short bullet list. Do not repeat the overview.
9. Use `##` for sections and `###` only for a necessary subsection. Do not use `#`.
