# Harden topic SVG upload scan and serve headers

[Pull request #66](https://github.com/markoilicni/experiment_api/pull/66)

## Summary

- Topic SVG uploads are scanned in full for `<script`, `javascript:`, and event-handler attributes.
- Dangerous SVG is rejected with 400.
- SVG GET responses include CSP and `X-Content-Type-Options: nosniff`.

## Behavior

- Clean SVG/PNG/JPEG upload still stores `{slug}-{n}.{ext}` and does not mutate `Topic.content`.
- `GET /api/v1/assets/topics/:fileName` remains public with long cache and ETag.
- PNG/JPEG responses get nosniff; SVG also gets `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; sandbox`.

## Endpoints

- `POST /api/v1/topics/:topicId/images`
- `GET /api/v1/assets/topics/:fileName`

## Errors

- Script, `javascript:`, or `on…=` anywhere in the SVG → 400
- Wrong type, oversize, missing file, or missing write access stay as before
