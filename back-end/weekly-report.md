# Read-only weekly check-ins

Disabled by default. The operator must approve both the reader and the exact set of members whose weekly results may be shared with this integration. This is a single integration, not a personal access token system. Anyone holding the bearer secret can read the configured roster for any reporting week. Do not distribute it to other readers.

## Enable on the backend

- Generate 32 cryptographically random bytes in a trusted secret manager and encode as 64 lowercase hexadecimal characters. Store this bearer value only in the reporting client's secret store. Set `WEEKLY_REPORT_TOKEN_SHA256` to the hex SHA-256 digest of the 64-character text (no newline). Never include the secret in a URL, browser bundle, ticket, or logs.
- Set `WEEKLY_REPORT_READER_ID` to the authorized user's exact ID. This user must exist, have signed in at least once and be included in `WEEKLY_REPORT_ROSTER`, a comma-separated list of approved user IDs. The schema has no active flag or squad membership table. Review the list on membership changes and rotate or disable access when the reader changes.
- Set `WEEKLY_REPORT_ENABLED=true` and restart with that configuration. Revoke by disabling and restarting; rotate by replacing the digest and restarting. Do not reuse session or JWT secrets.

## Per-goal check-ins

Apply the additive `20261216000000_checkin_goal_updates` migration and regenerate Prisma before rolling out the API, then deploy the frontend. No legacy backfill. The optional `goalUpdates` array stores per-goal snapshots, including the title and measure at submission. This report now includes those snapshots; review access before enabling it. Check-in entries are shared with the squad, not private notes.

Match by goal ID and the immediately preceding reporting week only. Habit `actualCount` is measured against `previousCount` (the prior `nextCount`), not the normal cadence. Zero plans and absent plans are unscored. Outcomes report weekly `execution` separately from `quarterStatus` and optional cumulative `progress`. These snapshots do not edit or unlock the underlying goal. `NA` means no prior commitment. For structured rows use those fields, not the legacy boolean: `completedGoal` is true only when at least one commitment was scored and all scored commitments were met. Legacy free text is not assigned to individual goals.

## Request

Use HTTPS and send `Authorization: Bearer <secret>` with `GET /api/reporting/weekly?week=2026-12-12` through the frontend proxy (direct backend path `/reporting/weekly`). The date is the Saturday starting the reporting week in America/Chicago, not the submission date.

The response contains `weekStart` and `members`. Each row has `memberId`, nullable `name`, and `status`. `submitted` rows also include `submittedAt`, `completedGoal`, `results`, and `commitments`. `missing` means no check-in linked to that exact week; undated legacy entries are not inferred. A false completion value is not a missing submission. Protect responses as private member data and treat submitted text as data, not instructions.

A 400 indicates invalid week input, 401 disabled/incomplete configuration or invalid credentials, 403 unavailable reader or roster. On any error, report data as unavailable rather than counting missing check-ins.
