# Add summary to topic content JSON

[Pull request #53](https://github.com/markoilicni/experiment_api/pull/53)

## Summary

- Adds required `summary` to `TopicContent`: a short plain-text preview for lists and cards, separate from `intro`.
- Updates `docs/topic-content` schema, example, README, and generation prompts.

## Behavior

- New content writes must include a non-empty `summary`.
- Existing stored content without `summary` stays unchanged until the next content write.
