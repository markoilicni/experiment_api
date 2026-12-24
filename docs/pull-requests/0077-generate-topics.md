# Generate topic content with the local agent CLI

[Pull request #77](https://github.com/markoilicni/experiment_api/pull/77)

## Summary

- Adds `npm run generate:topics -- <pending.json> <out-dir>` to fill a pending export batch with the local Cursor Agent CLI.
- The command does not write the database.

## Behavior

- Default batch size is 10. `--limit` may be 1–20. Default model is `auto`; `--model` may pin another id.
- `agent` must be on PATH and `agent status` must show a login.
- The agent reads `docs/topic-content/prompt-cli-fill.md` and writes `filled.json`, `progress.json`, and optional teaching SVG files into the output folder.

## Endpoints

None. This is a CLI command.

## Errors

- Missing paths, bad `--limit`, or unknown flag → CLI exit 1
- Agent missing, not logged in, or invalid `filled.json` → CLI exit 1
