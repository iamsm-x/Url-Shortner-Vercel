# SHRINKR — Product Requirements Document

## 1. Product Overview
**Project:** Level 2 — Project 4  
**Product:** SHRINKR — URL Shortener

SHRINKR is a lightweight URL-shortening application. A user submits a long URL and may choose a custom short code; otherwise, the application generates one. It stores the mapping in a backend, redirects visitors from the short URL to the original destination, and displays created links with click counts.

## 2. Problem Statement
Long URLs are inconvenient to share and visually cluttered. Users need a simple way to create compact links and see how often those links are opened.

## 3. Goals
- Accept a valid long URL.
- Generate a unique, shareable short URL.
- Let users optionally choose a validated, available short code.
- Persist the original URL and short-code mapping in a backend.
- Redirect visitors to the original URL.
- Display created links and their click counts.
- Provide clear loading, success, empty, validation, and error states.

## 4. Non-Goals
The MVP does not require authentication, QR codes, link expiration, advanced analytics, team workspaces, or paid plans. Do not build extensions before the core flow works.

## 5. Target User and Primary Journey
**Target user:** Anyone who needs to share a long URL in a shorter form.

1. User opens SHRINKR.
2. User enters a long URL and submits it.
3. The application validates the URL.
4. The user may enter a custom code or leave it blank.
5. The backend validates the custom code and stores it if available, or generates a unique code.
6. The frontend displays the short URL.
7. The user copies or opens the short URL.
8. A visitor opens the short URL and is redirected.
9. The click count is incremented and shown in the dashboard.

## 6. Functional Requirements

### FR-01: URL Input and Validation
- Provide a labelled URL input and a clear submit action.
- Trim leading and trailing whitespace.
- Reject empty or malformed URLs.
- Accept only `http` and `https` protocols.
- Validate on the backend even if client-side validation exists.

### FR-02: Short URL Generation
- If no custom code is supplied, generate a unique, URL-safe short code.
- Accept an optional custom code and normalize it to lowercase.
- Custom codes must be 3–30 characters from letters, numbers, hyphens, and underscores.
- Reject reserved route names (`api`, `admin`, `dashboard`, `login`, `register`, `settings`, and `health`) and return HTTP 409 when a code is already taken.
- Check for collisions before saving and retry if necessary.
- Enforce code uniqueness at the database level, including case-insensitive collisions.
- Construct the short URL using the configured public base URL.
- Do not use a frontend-only mapping for redirects.

### FR-03: Persistence
Store at least:
- `shortCode` — unique public code.
- `originalUrl` — destination URL.
- `createdAt` — creation timestamp.
- `clickCount` — number, initially `0`.
- `isCustom` — boolean, defaults to `false` for generated and pre-existing links.

Enforce uniqueness for the short code in persistent storage where supported.

### FR-04: Redirect
- Resolve a short code through the backend.
- Redirect to the stored original URL when found.
- Return a not-found response for unknown codes.
- Increment the click count for a successful resolution.
- Never redirect to an arbitrary destination supplied by a visitor.

### FR-05: Links Dashboard
- Display links created through the application.
- Show original URL, short URL, creation date, and click count.
- Handle long URLs with safe wrapping or truncation.
- Show an empty state when no links exist.
- Refresh the dashboard after a successful creation.

### FR-06: Copy Short URL
- Provide a copy action for each short URL.
- Confirm successful copying.
- Handle clipboard failures with a useful message and keep the URL selectable.

### FR-07: Loading and Errors
- Prevent duplicate submissions while a request is pending.
- Show loading feedback.
- Explain validation, network, backend, and unknown-code errors.

## 7. Suggested Data Model

| Field | Type | Description |
|---|---|---|
| `id` | Database-generated ID | Internal record identity |
| `shortCode` | Unique string | Code used in the short URL |
| `originalUrl` | String | Destination URL |
| `clickCount` | Number, default `0` | Successful redirect count |
| `createdAt` | Date/time | Creation timestamp |
| `isCustom` | Boolean, default `false` | Whether the user chose this code |

## 8. Suggested API Contract
For an Express implementation, the following REST routes are suitable:

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/links` | Create a short link with an optional custom code |
| `GET` | `/api/links` | List links for the dashboard |
| `GET` | `/api/links/:shortCode` | Retrieve link metadata if needed |
| `GET` | `/:shortCode` | Resolve and redirect |

Example create request:
```json
{ "originalUrl": "https://example.com/a/very/long/path", "customCode": "my-example" }
```

Example response:
```json
{
  "success": true,
  "shortCode": "my-example",
  "shortUrl": "https://your-domain.example/my-example",
  "originalUrl": "https://example.com/a/very/long/path",
  "clickCount": 0,
  "createdAt": "2026-12-04T10:00:00.000Z",
  "isCustom": true
}
```
Automatic generation omits `customCode`; its existing response fields remain and `isCustom` is `false`. Invalid custom codes return HTTP 400; duplicate codes return HTTP 409. The response includes `isCustom` to identify user-selected codes.

## 9. Non-Functional Requirements
- **Reliability:** Each generated code resolves to the correct stored destination.
- **Correctness:** Click counts increment only for successful short-link redirects.
- **Security:** Validate input on the server and protect credentials.
- **Performance:** Keep shortening and redirect flows lightweight.
- **Maintainability:** Separate UI, API, validation, persistence, and redirect logic.
- **Responsive design:** Support mobile, tablet, and desktop.
- **Accessibility:** Use semantic controls, labels, visible focus, and readable contrast.
- **Configuration:** Use environment variables for deployment-specific settings.

## 10. Acceptance Criteria
- [ ] Valid HTTP/HTTPS URLs can be shortened.
- [ ] Empty and invalid URLs are rejected with clear feedback.
- [ ] A unique short code is generated and persisted.
- [ ] Valid custom codes are normalized, reserved/invalid codes rejected, and duplicate codes return 409.
- [ ] The short URL is displayed and can be copied.
- [ ] Opening the short URL redirects to the correct destination.
- [ ] Unknown short codes return not found.
- [ ] Successful redirects increment the click count.
- [ ] Dashboard shows created links and click counts.
- [ ] Loading, empty, success, and error states work.
- [ ] The deployed application supports redirect routes.
- [ ] README documents setup and environment variables.

## 11. Test Scenarios
1. Submit valid HTTPS and HTTP URLs.
2. Submit empty input, malformed text, and unsupported protocols.
3. Submit a URL with leading/trailing spaces.
4. Create multiple links and check code uniqueness.
5. Open a generated short URL and verify its destination.
6. Open an unknown code and verify not-found behaviour.
7. Open one short URL multiple times and verify click counts.
8. Refresh the dashboard and verify persisted records remain.
9. Simulate network/backend failure.
10. Test on a narrow mobile viewport.
11. Submit valid, duplicate, reserved, too-short, too-long, whitespace, and invalid-character custom codes.
12. Submit simultaneous requests for the same custom code and confirm only one succeeds.

## 12. Submission Deliverables
- Deployed application URL.
- Public source-code repository.
- README with installation, configuration, and run instructions.
- Short reflection: what was built, what broke, and what would be improved.
- Brief walkthrough explaining validation, code generation, persistence, redirects, and click counting.
