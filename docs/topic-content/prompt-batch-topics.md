# Prompt: fill content for a list of topics (approach 3 / agent session)

Use in a Cursor agent session (or similar) with extract → fill → write-back.
Schema: [`schema.json`](./schema.json). Example: [`example.json`](./example.json).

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

Read docs/topic-content/schema.json and docs/topic-content/example.json.
Read the input list from topics-to-fill.json (or the list provided in chat).

For each topic, one at a time:
1. Draft content for mid-level developers: concise, no fluff.
2. intro: brief what/why.
3. subtopics: structured outline (title + points). Richer for large topics.
4. codeExamples: short, relevant; [] only if code does not apply.
5. keyTakeaways: durable bullets.
6. interviewMisconceptions: common wrong mental models / interview traps (not the same as takeaways).
7. resources: real primary docs only (MDN, specs, official docs). Never invent URLs. Optional why.
8. Validate mentally against the schema (required keys, no recommendations/mustKnow/interviewTraps).
9. Append { "id", "content" } to topics-filled.json before moving to the next topic.

Do not edit the Nest app or database in this step. Write-back is a separate script/PATCH step.
If a topic is unclear, still produce best-effort content and note uncertainty only inside interviewMisconceptions or subtopics points — never outside the JSON.
```

## Write-back (separate step)

For each filled item, `PATCH /api/v1/topics/:id` with body `{ "content": <object> }` as SUPER, or update via Prisma. Reject payloads that fail TopicContentDto validation.
