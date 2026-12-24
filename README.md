# API (Point 1)

NestJS + Prisma + SQLite learning webservice.

## Quick start

```bash
npm install
npx prisma migrate dev --name init
npx prisma db seed
npm run start:dev
```

- API base: `http://localhost:3000/api/v1`
- Swagger: `http://localhost:3000/docs`
- Seed login: `superadmin` / `super/1234`

## Config (`.env`)

| Variable | Default | Meaning |
| --- | --- | --- |
| `DATABASE_URL` | `file:./dev.db` | SQLite file (relative to `prisma/`) |
| `JWT_ACCESS_SECRET` | — | Access token secret |
| `JWT_REFRESH_SECRET` | — | Refresh token secret |
| `JWT_ACCESS_EXPIRES_IN` | `1h` | Access TTL |
| `JWT_REFRESH_EXPIRES_IN` | `1d` | Refresh TTL |
| `PORT` | `3000` | HTTP port |
| `PUBLIC_API_ORIGIN` | `http://localhost:3000` | Origin used when topic GET rewrites Markdown image names to absolute asset URLs |

## Import topics

The API server does not need to be running. Run from this package so Prisma can read `.env` and images land in `assets/topics/`.

```bash
npm run import:topics -- --topic-group-slug=css ../css-topics.json
npm run import:topics -- --topic-group-slug=css --topic-data-dir=../topic-content/css ../css-topics.json
```

The catalog file is a JSON array of `{ name, slug, description?, isPdp?, level }`. `--topic-data-dir` loads `{slug}.json` lesson files. Local Markdown images in that directory are copied to `assets/topics/` as `{slug}-{n}.{ext}`. Stored Markdown keeps those file names. Topic GET rewrites them to `{PUBLIC_API_ORIGIN}/api/v1/assets/topics/{name}`.

Incomplete or duplicate rows are skipped and listed. An existing topic in the target group is reused so a later run can attach content. The command exits non-zero if any row was skipped or the group/file cannot be read.

## Export topics

The API server does not need to be running. Run from this package so Prisma can read `.env`.

```bash
npm run export:topics -- ../topics-pending.json
```

The command writes topics from every group that have empty `content`, or `needsContentUpdate` with a non-empty `contentUpdateNote`. Each row includes `topicGroupSlug` and the topic fields. Empty content is omitted; stored content JSON is copied as-is, including image file names. The file is a JSON array sorted by group slug, then level, then name. An empty result writes `[]`. A missing output path or unknown flag exits non-zero.

## Generate topics

The API server does not need to be running. The local Cursor Agent CLI (`agent`) must be installed and logged in.

```bash
npm run generate:topics -- ../topics-pending.json ../topics-filled
npm run generate:topics -- --limit=5 --model=auto ../topics-pending.json ../topics-filled
```

The command takes the first N rows from the export JSON (default 10, max 20) and asks the agent to write `filled.json`, `progress.json`, and any teaching SVG files into the output directory. It does not write the database. Agent instructions live in `docs/topic-content/prompt-cli-fill.md`. Missing `agent`, a logged-out session, or invalid `filled.json` exits non-zero.

## Import topic content

The API server does not need to be running. Run from this package so Prisma can read `.env` and images land in `assets/topics/`.

```bash
npm run import:topic-content -- ../topics-filled
```

The command reads `filled.json` from that directory, finds each topic by `id`, copies local Markdown images to stored `{slug}-{n}` names, writes `content`, and clears `needsContentUpdate` and `contentUpdateNote`. Invalid or missing rows are skipped and listed. The command exits non-zero if any row was skipped.

## Content job

The API server does not need to be running. The machine needs the API package, a logged-in `agent` CLI, and `DATABASE_URL` for the target database.

```bash
npm run content:job -- --limit=10 --work-dir=work/content-job
```

The job exports pending topics, generates one batch, and imports the filled content. Only one job may run at a time. Missing `agent`, a logged-out session, a busy lock, or a skipped import row exits non-zero.

## Content job API (experimental)

SUPER may start the same job from the API. The OS command remains the primary path.

- `GET /api/v1/topics/content-jobs/current` — current or last status
- `POST /api/v1/topics/content-jobs` — start when idle (`202`); `409` with the current status when a job is already running

Status includes `state`, `remaining`, `total`, `currentSlug`, and `error`.

Architecture notes: see `../docs/architecture-decisions-webservice.md`.
