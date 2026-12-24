# Import filled topic content JSON into the database

[Pull request #78](https://github.com/markoilicni/experiment_api/pull/78)

## Summary

- Adds `npm run import:topic-content -- <filled-dir>` to write agent-filled content onto existing topics by `id`.
- Local SVG files in that directory are copied to `assets/topics/` as `{slug}-{n}`.

## Behavior

- Reads `filled.json` from the filled directory.
- Reuses the same content validation and image rewrite as `import:topics`.
- After a successful write, sets `needsContentUpdate` to false and `contentUpdateNote` to null.
- Invalid or missing rows are skipped and listed.

## Endpoints

None. This is a CLI command.

## Errors

- Missing directory or unknown flag → CLI exit 1
- Unreadable `filled.json`, or any skipped row → CLI exit 1
