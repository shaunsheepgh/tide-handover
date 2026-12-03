# Tide · Asset Handover

Tide tracks boxes and pallets collected and returned by drivers. It includes an asset catalogue with photo uploads, driver approvals, QR shortcuts, dispatches, receipts and Excel exports.

The application runs on Cloudflare Workers and D1. The same Tide email and password form serves both drivers and administrators.

## Deploy in the client's Cloudflare account

Use Node.js 24 and pnpm. Clone this repository, then run:

```bash
pnpm install --frozen-lockfile
pnpm test
pnpm build
pnpm exec wrangler login
pnpm exec wrangler d1 create tide-handover --binding DB --update-config=false
```

Copy the database ID from the create command. Run the following with that ID. The script applies migrations and deploys the built Worker.

```bash
TIDE_DATABASE_ID=<database-uuid> pnpm run deploy
```

In the deployed Worker's **Settings → Variables and Secrets**, set the following values as secrets. Generate the two random values separately with `openssl rand -hex 32`.

| Secret | Value |
| --- | --- |
| `TIDE_OWNER_EMAIL` | The client's administrator email |
| `TIDE_SETUP_TOKEN` | A random one-time setup code of at least 32 characters |
| `TIDE_SESSION_KEY` | A separate random key for signing sessions |

Open the new Worker URL with `/?setup` appended. Enter the configured email, setup code, the owner's name and their chosen password. After setup, delete the `TIDE_SETUP_TOKEN` secret. The setup endpoint stops creating owners as soon as the first owner exists. The normal sign-in page uses the base URL.

The owner can add administrators under **Accounts & QR**. Drivers register from the home page and wait for approval. Confirm a driver's identity before approving their account. This release does not send verification or password recovery emails.

New deployments start with a fresh database and sample catalogue assets. Driver accounts, handovers and uploaded photos from a previous deployment are not copied automatically. Use the Excel download to retain a record before moving to a new deployment.

## Development

Run `pnpm test` for business rules and access rules, `pnpm exec tsc --noEmit` for type checking, and `pnpm test:integration` after building to exercise sign-in, account approvals and photo storage in a local Worker. `pnpm build` produces the Worker and its static files. The committed Wrangler configuration contains a placeholder database ID for local builds. The deploy script inserts the real ID into the generated configuration without committing it.

Photo uploads are processed to a maximum of 1,000,000 bytes and stored in D1. Passwords are salted and hashed. The browser has an eight-hour session limit, and server-side checks limit each driver to their own records. Sign out after use on shared devices.
