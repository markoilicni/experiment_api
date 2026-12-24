# Export topics that need content into JSON

[Pull request #72](https://github.com/markoilicni/experiment_api/pull/72)

## Summary

- Adds `npm run export:topics -- <path>` to write topics that still need content work into a JSON file.
- The API server does not need to be running. Prisma reads `.env`.

## Behavior

- Exports topics from every group when `content` is empty, or when `needsContentUpdate` is true and `contentUpdateNote` is a non-empty string.
- Each row includes `topicGroupSlug` and the topic fields. Empty content is omitted; stored content JSON is copied as-is, including image file names.
- The file is a JSON array sorted by group slug, then level, then name. An empty result writes `[]`.

## Endpoints

None. This is a CLI command.

## Errors

- Missing output path, extra positional path, or unknown flag → CLI exit 1
