These are local browser QA harnesses, excluded from deployed public assets. The UI harness attaches synthetic identity headers to the local preview to exercise the actual API without modifying the platform auth helper. All fixtures use `.test` emails and a separate local D1 database.

To reproduce on a disposable local preview, generate the SQL with `node tests/make-local-fixture.mjs`, apply it to LOCAL D1 using the starter's local migration command, and temporarily copy these HTML harnesses into `public/`. Open them only at the managed preview's `terminal.local` host. Remove them from `public/` before building or publishing. Do not use fixture headers or fixture SQL against a hosted Site.

`__qa.html`: admin UI; add `?actor=daniel` for the sample driver.
`__qa-phone.html`: 390 × 844 iframe for responsive QA.
`__qa-checks.html`: independent concurrent writes, duplicate requests, return reservation, role checks, QR generation, upload ceiling and XLSX endpoint.
`__qa-upload.html`: an isolated diagnostic for the raw oversized-upload response.
