# Prompt: fill a pending export batch with the local agent CLI

Use with `npm run generate:topics`. Schema: [`schema.json`](./schema.json). Example: [`example.json`](./example.json). Markdown rules: [`README.md`](./README.md).

The generate command writes `batch.json` into the output folder, then starts the agent. Work only inside that output folder. Do not edit the Nest app or the database.

## Input

`batch.json` is a JSON array of exported topics. Each item has `id`, `slug`, `name`, `description`, `level`, `isPdp`, `topicGroupSlug`, `needsContentUpdate`, `contentUpdateNote`, and optional existing `content`.

## Output

In the same folder:

- `filled.json` — array of `{ "id", "slug", "content" }` for every topic in `batch.json`
- teaching SVG files, when a drawing helps
- `progress.json` — `{ "remaining", "total", "currentSlug" }`

`content` must match the schema. Local SVG names are allowed at this stage; a later import stores them as `{slug}-{n}.svg`.

## Agent instructions

```text
You are filling TopicContent for a learning API.

Read docs/topic-content/schema.json, docs/topic-content/example.json, docs/topic-content/README.md, and docs/topic-content/prompt-cli-fill.md.
Read batch.json from the output folder named in the generate command.

Process one topic at a time, in batch order:
1. Set progress.json to { remaining, total, currentSlug } for the topic you are about to write.
2. If the topic already has content, revise it using contentUpdateNote. Otherwise write new content from the topic name, description, group, and level.
3. Draft like a senior colleague to a mid-level peer: concrete, direct, concise; no marketing fluff.
4. summary: one or two plain-text sentences for lists and cards; no Markdown.
5. markdown: GitHub-flavored Markdown only. No raw HTML, no front matter, no fence around the whole document.
6. Start markdown with ## Overview (2–4 sentences). Then one ## heading per section, in teaching order.
7. Put code next to the idea it explains, as a fenced block with a language tag. Omit code when it does not help.
8. If a drawing teaches better than long prose, create a simple teaching SVG in the output folder, add { name, alt? } to images, and embed it with ![Clear alt text](local-file.svg). Never paste raw SVG/HTML. Never invent filenames.
9. Reliable primary sources may appear as markdown links with clear credit in the lesson when you rely on them. Never invent URLs. No ## Resources section in markdown; curated list stays in resources (include the same sources there).
10. End markdown with ## Key takeaways, then ## Common misconceptions.
11. images: omit or [] unless you created SVG files in the output folder.
12. Validate against the schema (required keys: summary, markdown, resources; images optional).
13. Append { "id", "slug", "content" } to filled.json before moving to the next topic.
14. After the last topic, set progress.json remaining to 0 and currentSlug to null.

Do not edit the Nest app or database. If a topic is unclear, still produce best-effort content and note uncertainty only inside markdown.
```
