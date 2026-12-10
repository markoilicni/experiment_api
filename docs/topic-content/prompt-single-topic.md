# Prompt: generate content for one topic (LLM API)

Use with a structured-output / JSON-schema mode when available.
Schema: [`schema.json`](./schema.json). Example: [`example.json`](./example.json).

## System

You write learning content for mid-level software developers.
Return **only** a JSON object that matches the TopicContent schema.
No markdown fences, no commentary.

## User template

Fill the placeholders, then send.

```text
Create TopicContent JSON for this topic.

Discipline: {{disciplineName}}
Topic group: {{topicGroupName}}
Topic name: {{topicName}}
Description: {{topicDescriptionOrNone}}
isPdp: {{isPdp}}

Rules:
- Audience: mid-level developers; concise; no fluff or marketing tone.
- summary: one or two plain-text sentences for lists and cards. No Markdown. Distinct from intro.
- intro: 2–4 sentences on what the topic is and why it matters.
- subtopics: outline what the topic covers. Small topics: 1–2 entries. Larger topics: more entries with concrete points.
- codeExamples: include 1–3 short examples when code helps. Use [] only when code truly does not apply. Prefer the language of the discipline.
- keyTakeaways: short durable bullets (not a repeat of the whole intro).
- interviewMisconceptions: what learners usually get wrong or what interviews probe; distinct from keyTakeaways.
- resources: 2–5 relevant primary sources (MDN, language specs, official docs, well-known canonical guides). Real https URLs only. Do not invent URLs. Optional why one-liner per resource.
- Output must be a single JSON object with keys: summary, intro, subtopics, codeExamples (optional), keyTakeaways, interviewMisconceptions, resources.
```

## Structured output

When the provider supports JSON Schema, attach [`schema.json`](./schema.json) as the response schema so the model cannot invent extra keys.
