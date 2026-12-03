# Tide · Shared Asset Handover

A small, personal web app for reusable boxes and pallets. It uses the existing Sites address with a Vinext frontend, a Cloudflare Worker API, D1 records and R2 photos. No external hosting or database account is required for this deployment.

## First use

1. Open the public Tide page. The owner signs in using the administrator link.
2. Check Asset catalogue and replace sample photos and dimensions with the actual items.
3. Drivers select **Create driver account**, enter their name and email, and choose a password.
4. Confirm each driver's details directly with them and click **Approve** under **Accounts & QR**. Tide does not currently verify email addresses or send password reset emails.
5. Drivers can sign in with email and password, or scan their QR to open the same sign-in page. The QR contains a link only. The browser session ends on sign-out or after eight hours. On shared phones, sign out after use.
6. Plan a dispatch or let the driver confirm a manual collection. The driver acknowledges their actual count; differences need a reason.
7. Drivers submit returns. The warehouse acknowledges physical receipt, then custody decreases.
8. Download Excel for six sheets: Dashboard, Drivers, Balances, Activity, Dispatches and Assets. Drivers’ exports contain only their own records.

Previous browser-only sample quantities are not imported into the shared database. The cloud workspace starts with the reference assets and no driver or movement records.

## Photos

JPEG, PNG and WebP input; up to 25 MB before processing. The browser preserves aspect ratio, reduces the longest edge to at most 1,600 px, converts to JPEG and progressively reduces quality/dimensions until at most **1,000,000 bytes**. The server independently limits the request body and checks image signatures. HEIC needs conversion to JPEG first. Original photos are not retained.

## Identity and data

- Sites handles administrator sign-in. Self-registered drivers use their own Tide credentials and can sign in after approval. Tide stores salted password hashes and signs browser sessions using the secret runtime variable `TIDE_SESSION_KEY`. Existing ChatGPT-linked accounts can still use the administrator sign-in link.
- Every API action authorizes membership and role on the server. Drivers cannot read other drivers’ records, promote themselves or acknowledge warehouse returns.
- One D1 workspace row is appropriate for this small personal workload. Updates use a revision compare-and-swap with bounded retries, avoiding last-write-wins data loss. Request IDs prevent duplicate submissions on a retried request.
- A submitted return reserves its quantities. Receipt reduces custody once. Archives preserve historical movements and allow returns of archived stock.
- Changes and actor names are recorded in a server-side audit trail.
- Reads refresh every 15 seconds while the page is visible; a draft stays on screen. Saving needs a network connection.
- Data and photos are served with private no-store responses. Secrets belong in runtime environment settings, never client code.

## Development and checks

The Sites skill manages dependencies, preview, builds, source synchronization and deployment. Preserve `.openai/hosting.json` and the `sites()` Vite integration.

- `pnpm test`: domain, permissions, duplicate submission, return reservation, photo-size and Excel-package checks.
- `pnpm exec tsc --noEmit`: type check.
- `pnpm run db:generate`: generate an appended schema migration after changing `db/schema.ts`.
- Build using the Sites skill’s `build-site.mjs` helper. Apply generated SQL to local D1 for local preview; publishing applies hosted migrations separately.

Set `TIDE_OWNER_EMAIL` as a secret using Sites runtime environment tools. Do not place its value in tracked files. Local test fixtures are separate from production and are never shipped.

## Validation on 2 November 2026

18 automated tests and 11 local API checks passed, including simultaneous updates and upload rejection. The six-sheet workbook was independently opened with openpyxl. An isolated local browser test covered admin dispatch → driver confirmation → pending return → warehouse receipt and cross-session balance updates. A 9,013,757-byte PNG compressed to approximately 891 KB and uploaded successfully. Local browser identity headers were test fixtures; the platform’s hosted sign-in remains the identity provider. Driver access uses the public sign-in page and requires administrator approval.
