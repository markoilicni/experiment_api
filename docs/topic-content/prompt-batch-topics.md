# Prompt: fill content for a list of topics (approach 3 / agent session)

Use in a Cursor agent session (or similar) with extract → fill → write-back.
Schema: [`schema.json`](./schema.json). Example: [`example.json`](./example.json).
Markdown rules: [`README.md`](./README.md).

## Goal

For each topic in the input list that has no content yet, produce one TopicContent object.
Process **one topic at a time**. Append results to a results file; do not invent fake URLs.

## Input file shape (example)

`topics-to-fill.json`:

```json
[
  {
    "id": "clxyz...",
    "name": "Closures",
    "description": null,
    "isPdp": false,
    "disciplineName": "JavaScript",
    "topicGroupName": "Language core"
  }
]
```

## Output file shape

`topics-filled.json` (append after each topic):

```json
[
  {
    "id": "clxyz...",
    "content": { }
  }
]
```

`content` must match [`schema.json`](./schema.json).

## Agent instructions

```text
You are filling TopicContent for a learning API.

Read docs/topic-content/schema.json, docs/topic-content/example.json, and docs/topic-content/README.md.
Read the input list from topics-to-fill.json (or the list provided in chat).

For each topic, one at a time:
1. Draft like a senior colleague to a mid-level peer: concrete, direct, concise; no marketing fluff.
2. summary: one or two plain-text sentences for lists and cards; no Markdown.
3. markdown: GitHub-flavored Markdown only. No raw HTML, no front matter, no fence around the whole document.
4. Start markdown with ## Overview (2–4 sentences). Then one ## heading per section, in teaching order.
5. Put code next to the idea it explains, as a fenced block with a language tag. Omit code when it does not help.
6. If a drawing teaches better than long prose, create a simple teaching SVG, upload as a topic image, add { name, alt? } to images, embed with ![Clear alt text]({name}) using the stored {slug}-{n} file name. Never paste raw SVG/HTML. Never invent filenames.
7. Reliable primary sources may appear as markdown links with clear credit in the lesson when you rely on them. Never invent URLs. No ## Resources section in markdown; curated list stays in resources (include the same sources there).
8. End markdown with ## Key takeaways, then ## Common misconceptions.
9. resources: real primary docs only (MDN, specs, official docs). Never invent URLs. Optional why.
10. images: omit or [] unless real uploaded filenames exist for this topic.
11. Validate mentally against the schema (required keys: summary, markdown, resources; images optional).
12. Append { "id", "content" } to topics-filled.json before moving to the next topic.

Do not edit the Nest app or database in this step. Write-back is a separate script/PATCH step.
If a topic is unclear, still produce best-effort content and note uncertainty only inside markdown — never outside the JSON.
```

## Write-back (separate step)

For each filled item, `PATCH /api/v1/topics/:id` with body `{ "content": <object> }` as SUPER, or update via Prisma. Reject payloads that fail TopicContentDto validation.
