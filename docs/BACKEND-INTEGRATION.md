# KemSight Backend Integration Guide

KemSight's frontend isolates all HTTP transport, runtime Zod schema validation, and mock fixtures behind `src/lib/api/` (`KemSightClient`). UI components and Svelte stores import `api` from `#lib/api` and never call `fetch` directly.

## One-Line Backend Switch

To switch from the deterministic in-browser mock adapter to a live FastAPI backend, set in `.env`:

```env
PUBLIC_USE_MOCK_API=false
PUBLIC_API_BASE_URL=https://your-api-host/api/v1
```

(Alternatively, setting `PUBLIC_DATA_SOURCE=http` when `PUBLIC_USE_MOCK_API` is unset also enables live mode.)

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `PUBLIC_USE_MOCK_API` | `true` | Enables deterministic in-memory fixtures and demo accounts when not `'false'`. |
| `PUBLIC_DATA_SOURCE` | `""` | Alternative switch: `'http'` activates live FastAPI mode when `PUBLIC_USE_MOCK_API` is unset. |
| `PUBLIC_API_BASE_URL` | `"/api/v1"` | Base URL prepended to all FastAPI routes. Use `/api/v1` for a same-origin reverse proxy or a full `https://` origin. |
| `PUBLIC_RECOGNITION_MODE` | `"sync"` | `"sync"` calls `POST /predict/artifact`; `"async"` uses `POST /recognitions` (`202`) + polling `GET /recognitions/{requestId}`. |
| `PUBLIC_CHAT_API_URL` | `""` | Optional endpoint for Bot Ankh Amon / Kemi AI chat (`POST` JSON `{ provider, locale, messages }`). When blank, live chat shows a pending notice. |
| `PUBLIC_CONTACT_EMAIL` | `""` | Optional `mailto:` address shown on the Contact page. |
| `BASE_PATH` | `""` | Build-time subpath prefix (must start with `/`) consumed by `vite.config.ts` `paths.base`. |

## Endpoint Contract

All responses are validated at runtime with Zod schemas in `src/lib/api/types.ts` and `src/lib/api/adapters/fastapi.ts`. All external URLs are sanitized via `sanitizeUrl()` to allow `http:` and `https:` only.

### Artifacts & Search

- `GET /artifacts?page=1&limit=12&period=...&is_abroad=true|false`
  - Returns `{ total: number, page: number, items: SummaryRecord[] }`.
- `GET /artifacts/search?q=...`
  - Returns `SummaryRecord[]` or `{ items: SummaryRecord[] }`. Client applies `period`, `is_abroad`, and pagination slices when needed.
- `GET /artifacts/{id}`
  - Returns `ArtifactRecord` (`id`, `name_en`, `name_ar`, `description_en`, `description_ar`, `historical_period`, `current_location`, `is_abroad`, `primary_image_url`, `images[]`, `sources[]`).

### Recognition

- **Sync mode (`PUBLIC_RECOGNITION_MODE=sync`)**:
  - `POST /predict/artifact` (`multipart/form-data` with field `file`, `Idempotency-Key` header, 60s timeout).
  - Response: `{ recognized: true, confidence: number, artifact: SummaryRecord }` or `{ recognized: false, confidence: number }`.
- **Async queued mode (`PUBLIC_RECOGNITION_MODE=async`)**:
  - `POST /recognitions` (`multipart/form-data` with `image`, `locale`, `Idempotency-Key`). Returns `202 { requestId, status: "queued", pollAfterMs }`.
  - `GET /recognitions/{requestId}?locale=en|ar`. Returns `{ status: "queued" | "processing", requestId, pollAfterMs }`, `{ status: "complete", requestId, result }`, or `{ status: "failed", requestId, error }`.
- **Recognition history**:
  - `GET /recognitions/history` (Bearer token). Returns `RecognitionHistoryEntry[]` (gracefully returns `[]` on `404`).

### Authentication & Profile

- `POST /auth/login` — `{ email, password }` -> `{ access_token, token_type: "bearer", role }`.
- `POST /auth/register` — `{ email, password, full_name }` -> `200`/`201`.
- `GET /auth/me` — Bearer token -> `{ full_name, email, role, points?, created_at? }`.

### Admin & Catalog Writes (Bearer Admin Token)

- `GET /admin/stats` -> `{ total_artifacts?, recognition_requests?, successful_recognitions?, unrecognized_requests? }`.
- `POST /admin/artifacts` — JSON `ArtifactDraft` -> `ArtifactRecord`.
- `PUT /admin/artifacts/{id}` — JSON `ArtifactDraft` -> `ArtifactRecord`.
- `DELETE /admin/artifacts/{id}` -> `204` or `200`.
- `POST /admin/artifacts/{id}/images` — `multipart/form-data` (`file`, `source_url?`, `license`, `is_primary`) -> `ArtifactRecord`.

### AI Guide Chat

- `POST ${PUBLIC_CHAT_API_URL}` — `{ provider: "gemini" | "nvidia", locale: "en" | "ar", messages: [{ role, content }] }` -> `{ reply: string, sources?: [{ title, url? }] }`.

## Error Normalization

Non-2xx responses and transport failures are mapped to `ServiceError` (`src/lib/api/types.ts`):

- `400` -> `INVALID_IMAGE`
- `401` -> `UNAUTHORIZED`
- `403` -> `FORBIDDEN`
- `404` -> `NOT_FOUND`
- `409` -> `CONFLICT`
- `413` -> `IMAGE_TOO_LARGE`
- `415` -> `UNSUPPORTED_IMAGE`
- `422` -> `VALIDATION`
- `429` -> `RATE_LIMITED` (parses numeric or HTTP-date `Retry-After` header)
- `5xx` -> `SERVICE_UNAVAILABLE` (retryable)
- Abort / timeout -> `CANCELED` or `TIMEOUT` (retryable)
- Invalid JSON or Zod schema mismatch -> `BAD_RESPONSE`

If the backend returns `{ "error": { "code", "retryable", "requestId", "retryAfterSeconds", "field" } }`, `apiFetch` preserves those structured fields without exposing raw server stack traces in the UI.
