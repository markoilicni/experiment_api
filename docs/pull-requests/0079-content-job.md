# Run the topic content pipeline as an OS job

[Pull request #79](https://github.com/markoilicni/experiment_api/pull/79)

## Summary

- Adds `npm run content:job` to export pending topics, generate one agent batch, and import the filled content.
- The API server does not need to be running. Prisma reads `DATABASE_URL`.

## Behavior

- Default `--limit` is 10 (max 20). Default `--work-dir` is `work/content-job`. Default model is `auto`.
- The job requires a logged-in `agent` CLI.
- A lock file allows only one content job at a time. A stale lock from a dead process is replaced.

## Endpoints

None. This is a CLI command.

## Errors

- Bad flags, missing or logged-out `agent`, a busy lock, or a skipped import row → CLI exit 1
