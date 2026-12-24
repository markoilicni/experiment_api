# Experimental SUPER endpoints to start and watch a content job

[Pull request #80](https://github.com/markoilicni/experiment_api/pull/80)

## Summary

- Adds experimental SUPER endpoints that start the same content job as `npm run content:job`.
- The OS job remains the primary path.

## Behavior

- `GET /api/v1/topics/content-jobs/current` returns `state`, `remaining`, `total`, `currentSlug`, and `error`.
- `POST /api/v1/topics/content-jobs` starts the job when idle and returns `202` with running status.
- A second start while a job is running returns `409` and the current status.
- Pipeline modules used by the CLI now live under `src/content-jobs/` so the API can call the same job function.

## Endpoints

- `GET /api/v1/topics/content-jobs/current`
- `POST /api/v1/topics/content-jobs`

## Errors

- Missing or invalid JWT → 401
- Role other than SUPER → 403
- Job already running → 409 with the current status body
