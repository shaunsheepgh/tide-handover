# NIE499 status — 1 November 2026

This status is based on the relevant conversation history available to the assistant, the current October discussion record and the user's instructions in this session. Historical plans are not evidence that a trial has happened.

| Workstream | Evidence / status | What remains |
| --- | --- | --- |
| Original proposal | A broader reusable seafood packaging loop was proposed: delivery, collection, cleaning, inspection, clean stock and reuse. Earlier app ideas also included routes/drop-offs and daily totals. | The new handover app does not establish completion of the wider packaging programme. |
| October site findings | Loose bags, handwriting, leakage, truck fit, stacking/nesting and unattended overnight deliveries were discussed. The sponsor saw potential in tracking reusable boxes, baskets, buckets and pallets. | Candidate measurements, actual specifications, loading fit and formal operational validation remain unverified in the recovered records. |
| Candidate trial | The debrief proposed 3–5 candidate models, 2–3 units per model, within SGD 500. A 3–7 day comparison on one truck with one driver was proposed, followed by about 20 units on two routes. | No completed procurement, driver comparison or live pilot result was established in the records reviewed. These are plans, not completed progress. |
| Prior app | Standalone issue/return tracking, driver acknowledgement, multiple named asset types and pallet recovery were discussed. Integration was to be deferred while systems changed. | No operational app or completed deployment was verified before this build. |
| Scope clarified today | The app records handover from the seafood company to third-party drivers. Admin manages catalogue and daily dispatches; drivers confirm actual quantities, manually or against the admin's plan. Both collections and returns are included. | Customer drop-offs, routing and full pool management remain outside this prototype. |
| Prototype built today | Admin overview, daily dispatch board, photo/name catalogue creation, optional dimensions/load, driver list and balances, planned/manual collections, discrepancy reasons, return submission and warehouse receipt, activity receipts and CSV export are implemented. | Shared records across devices and real authenticated roles are not implemented. A hosted private prototype demonstrates the complete flow in one browser. |
| Materials | The requested references cover a plastic pallet, blue PP box without a lid, blue PP box with a lid, white EPS foam box and reusable EPP insulated box. “APS” is interpreted provisionally as EPS. | Replace samples with actual company assets. Material choice alone does not verify a box's thermal holding time or safe load. |

## Design decisions from this session

- Admin is prioritised for desktop; driver controls are prioritised for phones.
- Photo and asset name are required. Dimensions and recommended load are optional.
- Track quantities by asset type and driver, with no fixed driver count.
- Admin can plan the day's dispatch; driver can also record a manual collection.
- A plan does not increase custody. Confirmed actual quantities do.
- A discrepancy requires a reason and remains visible for admin review.
- A submitted return remains in custody until warehouse receipt; its quantity is reserved so it cannot be submitted twice.
- Sample manufacturer photographs are linked to their sources in the catalogue.

## Outstanding project choices

1. Confirm actual company asset names, photo, dimensions and approved recommended load.
2. Confirm driver/vehicle roster, real identity method and warehouse acknowledgement owner.
3. Decide how an incorrect receipt is corrected while retaining its history.
4. Define whether driver-held totals also represent items left at customer premises, or whether customer custody needs a later separate record.
5. Run a short observed loading-and-return trial, using physical counts and driver time/feedback.
6. If the wider packaging trials proceed, agree frozen versus chilled product requirements and trial acceptance criteria separately. The October record explicitly states −18°C for its frozen application; this does not prove any sample box meets that requirement.

## Evidence reviewed

- *NIE499_Comprehensive_Discussion_and_Debrief_Comparison.docx*, consolidated 13 October 2026; current file read, especially sections 5, 9, 10 and 12. Library ID `libfile_4f7b2bf45cd881918a86d5dbd155c1da`.
- *T072_NIE499_GBA01 (1)(4).docx*, September proposal, background and original scope read. Library ID `libfile_d367075d46608191a3477c703124a9c6`.
- Relevant recovered conversations from September and 9 October 2026 concerning the driver prototype, standalone issue/return tracking and operational constraints.
- Current request and workflow answers on 1 November 2026 supersede the earlier app scope for this prototype.

## Update — 2 November 2026

The app has been upgraded from a browser-only demonstration to shared D1 records and R2 photo storage, with ChatGPT sign-in, server-enforced administrator/driver membership, assigned-account QR cards, six-sheet Excel export and automatic photo compression to 1,000,000 bytes maximum. Role previews are read-only. The shared workspace begins without the demonstration driver or movement records.

The existing Site audience is preserved as owner-private. Real driver rollout still requires names and exact ChatGPT sign-in emails, an app roster entry, and a Site access grant. Container suitability, physical trials and wider operational validation remain unverified.
