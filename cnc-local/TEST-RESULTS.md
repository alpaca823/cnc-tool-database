# v1.17.18 validation

Both editions passed the What's new browser test. All 44 shared backend tests passed. No changes to server or standalone storage. See AI-WORK-LOG.md for native checks.

# v1.17.17 validation

The report history browser test passed in both editions. It covered the default open state, collapse, persistence across reload and admin sign-in, keyboard reopening, and undo after reopening. Offline exports still reopened with working undo history. The public/admin Settings spacing test passed in both editions.

# v1.17.16 validation

All 44 backend cases passed. The tab thickness test covers optional and invalid values, the shared workspace response, older-client edit preservation, metric backup conversion and clearing a saved value. The two-edition browser test checked saving, editing and clearing tab thickness, the result and saved settings cards, a portable export and mobile layout. The offline plunge and coolant browser regression also passed.

# v1.17.15 validation

All 49 verification commands passed across both editions, including 43 backend cases. With a 4 MiB extra attachment, the workspace fetched 2,800 bytes and the small download fetched 230 bytes. Tests covered revision checks, attachment matching, failed and detached downloads, private counts, job starts and undo.

A rolled-back SQL probe confirmed service-only access, rejected a stale start, and verified count-only and counted-start transitions with synthetic records. A read-only query measured the production full JSON at 9,916,903 bytes and the new workspace projection at 534,873 bytes before compression. Live API v40 returned the same public workspace as v39, and revision revalidation passed. These are payload measurements, not billing totals.

# v1.17.14 validation

Both editions built with icons resized from the original PNG. Chromium decoded the shared 32 px favicon, 180 px touch icon and 192/512 px app icons. Chromium parsed the manifest with no errors and confirmed the launch URL and scope under the site’s GitHub Pages path. The offline HTML decoded its embedded PNG without an external icon request.

# v1.17.13 validation

The direct Aluminium → Lexan switch clipped the title on v1.17.12 in desktop Chromium at a narrow viewport. The expanded regression checks the switch at 880 px and 1440 px, and keeps coverage for the sidebar reset after the Done queue. Both editions passed. The offline Materials suite also passed.

# v1.17.12 validation

The new desktop regression reproduced the hidden Materials title on v1.17.11. On the fixed build, scrolling several screens down in Job Queue → Done, opening Materials, and selecting Lexan left the title fully below the sticky header at both steps. The regression passed in both editions. The Materials master/detail and both-edition Job Queue workflow checks also passed. Test records were isolated, and the release has no backend changes.

# v1.17.11 validation

Broad verification passed all 48 test commands across both editions.

The Feeds & Speeds browser test passed in both editions. The shared browser made no dedicated settings request with a current snapshot. After an edit from another session and cache expiration, it made one revision-checked workspace request and displayed the updated RPM. All 42 backend cases passed, including public field projection, photo reuse, and setting deletions.

Read-only production checks on API v39 matched the direct lookup's values and image fallbacks. With the same saved revision, three revision checks took a median 0.556 seconds versus 1.873 seconds for three direct settings requests. A full snapshot grew from 693,919 to 694,782 bytes in the live samples. Shared first load still fetches the full workspace snapshot.

# v1.17.10 validation

Four browser commands passed in both editions: corner rotation and touch dragging, stock placement and offline export, job completion and undo, and public stock recording. Mouse and touch gestures changed the angle while keeping the center fixed. The existing quarter-turn buttons, slider, exact angle, and movement controls also passed. Tests used isolated data.

# v1.17.9 validation

The full suite passed 47 of 48 commands. The cut-order export check timed out during the run and passed on an isolated rerun using the finished build. All 48 checks passed across the two runs, including 41 shared backend cases.

Both editions passed manual square and rectangular stock placement, rotation, dragging, CAD sizing, legacy remnant preservation, job completion, undo and offline export checks. A touch gesture initially switched to page scrolling before the drag finished. Applying the touch rule to the SVG canvas fixed the issue. The shared build rejected a changed decoder and retried successfully. Previewing a saved job size required no drawing request. No real shop changes or tracked downloads were used.

The initial HTML shrank from 10,214,028 to 298,542 bytes. In local Chromium with gzip, simulated 10 Mbps downloads and 60 ms latency, median DOMContentLoaded fell from 6.760 s to 0.876 s over three loads per build, excluding the shared API. With eight older cutouts and a 600-point input, five trials of 40 synchronous placement updates took a median 308 ms with v1.17.8 and 4.8 ms with the new rectangle. These measurements exclude painting and database time.

# v1.17.8 validation

Broad verification passed 47/47 commands, including 41 backend cases, including small save transport, conflict checks, undo and attached-drawing access. A small note write with a 4 MiB drawing in the fixture sent 303 bytes versus 5,594,182 bytes of full saved JSON. Service-role database probes verified insert/replacement, removal, stale rejection, invalid patch rollback and attached-only drawing reads. Both browser roles lack direct execute access. In a live read-only sample of three requests each, the same attached file read took a median 0.415 s with API v38 versus 1.527 s with API v37. No production records or download counts were changed by tests. The database still rewrites the JSON record internally.

# v1.17.7 validation

Broad verification passed 47/47 commands, including 40 backend cases. Both-edition browser checks verified material sorting without altering planned order, bulk start, and required photos on create and edit. Live API v37 rejected empty batches and missing photos. The production scan found five database save errors and five statement timeouts in the prior 24 hours, independent of the fixture tests.

# v1.17.6 validation

The Notes and Job Queue workflow browser tests passed in both editions. Add cut still scrolls to long queues, including the reduced-motion path. The v1.17.5 broad run passed 46/47 commands. Its Notes test timed out once and passed on rerun.

# v1.17.5 validation

Both editions passed the queued drawing prompt check for Cancel, Download only and Download and start at 390 px. Backend checks covered unchanged status and revision with a recorded count. Live API v36 confirmed preflight caching and safe rejection of invalid downloads. A synthetic 4 MiB decode took a median 62 ms versus 1,361 ms across five runs.

# v1.17.4 validation

Broad verification passed 47/47 commands, including all 39 backend cases. The shared browser check confirmed one initial snapshot for workspace and feed choices, grouped admin reads, and visibility of changes in another browser. Live API v35 returned 53 bytes for an unchanged revision and 657,226 bytes for the full snapshot in one read-only check. Observed times were 0.551 s and 1.612 s respectively. Both grouped admin routes rejected invalid sessions.

# v1.17.3 validation

38 backend checks passed. Both editions passed the Job Queue workflow check. Shared browser tests confirm one request and no workspace reload for Start job and Reopen. The SQL probe verified starting, completing, reopening, stale rejection and the undo snapshot. It was rolled back, and browser roles lack execute access. Live API v34 safely rejected nonexistent jobs for both actions.

# v1.17.2 validation

Both editions passed the download/status browser check. At 390px, all three status controls fit on the first screen above the filters in Classic and Comfortable. Mobile sidebar navigation into Job Queue resets scrolling to the top. Build and whitespace checks passed.

# v1.17.1 validation

38 backend cases passed, including queued-download starts, preview/background and failed-request exclusion, successful counts by job/drawing, stale-version rejection, admin undo, already-started revision stability and completed-job preservation. New both-edition browser checks passed for successful downloads and all three stage counters/filter buttons in Queue/Dashboard at 390 px in both Classic and Comfortable layouts, including empty stages. Broad run initially passed 45/46 commands; its drawing regression assumed no download audit event. Corrected its expected report counts and the both-edition recheck passed. All existing command coverage plus the new download/header checks is passing. Build and whitespace checks passed; Beta remains off.

Production SQL probes ran as service_role inside a rolled-back transaction: count and queued-to-In-process transition commit together, counter failure rolls back status, repeated downloads leave status revision unchanged, stale requests fail, and zero probe counters remain. Browser roles cannot execute the new security-invoker function. Security/performance/health checks completed with no warnings. No real drawings were downloaded for tests.

The isolated synthetic 5,596,020-byte state benchmark measured 8 validations/289 ms before and 1/41 ms after. These are parsing/validation timings on this test machine, not end-to-end site speed. Shared caches last one request and invalidate on raw-state changes; offline storage has no such cache. General saves request only row ID in responses; download-start sends only a job/report rather than attachment data. Large attachment storage in the shared state is still a remaining scaling limit.

The specifically requested empty Lexan entry was removed with guarded quantity/version/revision checks; SQL verification confirmed every other data field unchanged. This was authorized shop maintenance, not a test.

# v1.17.0 validation

37 backend cases passed. Added coverage for public lifecycle transitions, server-set completion dates, atomic bulk completion/stale and duplicate rejection, untouched stock, backup/import, conflict-safe undo, prior in-process restoration after stock completion, repeated cuts updating a single remnant and undo restoring geometry. Obsolete cut-source rows are marked for display cleanup without deleting audit/backup records; unrelated out-of-stock rows remain visible.

Broad verification initially passed 45/46 commands. The remaining report browser test assumed the old active-only default; explicitly selecting Active jobs corrected the expectation and its both-edition recheck passed. Job title selectors were updated to distinguish new status headings and Dashboard Add cut fixtures now open Job Queue. New workflow checks passed in both editions, including mobile touch targets, Add cut scrolling, public skip, bulk completion, UTC CSV/formula escaping, Classic/Comfortable preference persistence and cleanup visibility. Final stock drawing-workspace, completion, public placement/undo, material alerts and raw-material browser rechecks passed. Build and whitespace checks passed. Beta remains off.

Timesheet elapsed hours measure submission to completion, not machine runtime. Older unknown timestamps remain blank. Existing shared-backend resource limits identified in the read-only scan are not resolved by this workflow release.

# v1.16.15 validation

Passed: all 10 drawing parser cases, including construction layers/entities, isolated/collinear guides, attached dangling branches, unchanged cut area/bounds, original open/curved outlines, complex geometry and malformed-geometry rejection. New construction-line browser checks passed in both editions: visitor upload and job sizing, unchanged attachment bytes, reuse in placement, exact stock cut and mobile fit. Existing job-form, DWG upload/download/offline-preservation and public-placement/admin-undo browser regressions passed in both editions. Build and whitespace checks passed. Beta Testing remains off. Frontend-only change; shared API/storage rules are unchanged.

# v1.16.14 validation

Passed: 34 shared backend cases and 21 credential stress cases. Separate-account checks cover case-insensitive username/password login, uniqueness/reserved names, credential isolation, private lists/exports, legacy/default access, password reset and rename/delete session revocation across fresh requests, malformed saved credentials, cross-tab changes, concurrent shop writes and compare-and-swap conflicts. Both editions passed account-management browser checks, self-edit signout, logout clearing and mobile fit.

The broad run passed 42/44 commands initially. Corrected a stale test that clicked the removed Beta tab and a Notes test that clicked before admin loading completed; both corrected tests then passed, covering all 44 commands. Existing passwords, backups, drawings, placement/undo, jobs, inventory, notes and games passed. Build and whitespace checks passed. Beta Testing remains off. Live API v30 verified private account-list fields, forged-access denial, case-insensitive default login/logout and unchanged shop data; no production accounts were created for tests.

# v1.16.13 validation

Passed: 33 backend cases, including automatic immutable job dates, backup/portable preservation, invalid timestamp rejection, reliable create-report recovery, truly unknown legacy dates, delete/undo and admin creation. Both editions passed date sort/filter/completed-job checks, stable planned order and Dashboard order, disabled move controls in sorted views, offline snapshots, public roles and mobile layout. Existing cut-order and public-planning/undo regressions passed. Live API v29 returned consistent valid dates and preserved public-data privacy; verification was read-only with no production jobs created/changed. Build and whitespace checks passed. Beta Testing remains off.

# v1.16.12 validation

Passed: 32 backend cases, including percent bounds, optional/clear behavior, unit-independent percentage storage, older-client protection, backups and safe legacy distance handling with/without known diameter. Both editions passed percentage-only input/display, edit/save/clear, settings-card, offline snapshot and mobile checks. Existing plunge/mist and admin mill-setting regressions passed. Live API v28 rejects percentages above 100 and omits legacy distance fields from public settings; shop data was unchanged. Build and whitespace checks passed. Beta Testing remains off.

# v1.16.11 validation

Passed: 31 backend cases, including optional/positive stepover validation, clearing, older-client preservation, backups/portable data and one-time metric conversion. Both editions passed stepover browser checks for editing, public results, saved cards, clear/unspecified behavior, actual offline snapshot reopening and mobile fit. Existing plunge/mist and Feeds & Speeds admin regression checks passed. Live API v27 rejects invalid stepover without changing shop data. AI maintenance instructions and work-log links were checked; no historical work entries were fabricated. Build and whitespace checks passed. Beta Testing remains off.

# v1.16.10 validation

Passed: 30 backend tests, including threshold validation/protected edits, legacy-client preservation, backup/portable persistence, and rectangular/shaped cuts retaining source thresholds without passing them to new remnants. Both editions passed browser checks for editing inclusive thresholds, clearing/zero behavior, Dashboard/Inventory/Materials status, backup/offline snapshots, public roles, mobile layout and reload. Existing inventory/material and Dashboard spacing regressions passed. Live API v26 rejects unauthorized/invalid threshold edits without changing inventory. Build and whitespace checks passed. Beta Testing remains off.

# v1.16.9 validation

Passed: 29 backend cases, including per-job/drawing totals across fresh and concurrent simulated requests; zero changes for preview/background reads, invalid references and failed counter requests; admin-only access; and no counters in workspace data, backups or portable data. Both editions passed browser checks for Download-only tracking, count/time display grouped by job, shared-file separation, refresh, failure behavior, previews/background/offline exclusion, logout privacy and mobile/long-filename layout. Existing drawing upload/preview/download/offline, job-completion and What’s new checks passed. Beta Testing remains absent.

Production SQL checks passed under the service role: atomic increments, distinct job keys and monotonic timestamps; browser roles lack table/function permissions and RLS is enabled. Probe increments were rolled back, leaving zero tracking rows. Security issue checks completed with no findings. Live API v25 verified authorized empty totals, denied forged access, rejected invalid downloads and unchanged inventory; no real job drawing was downloaded for verification. Build/whitespace checks passed.

Totals measure successful served Download-button requests, not confirmation that the browser saved a file. Existing downloads are not backfilled. Totals live separately from inventory and are not reset by inventory imports.

# v1.16.8 validation

Passed: 28 backend cases, including part-photo format/size validation, atomic rejection, separation from CAD attachments, legacy edits/imports, backups/portable data and undo. Both editions passed part-photo browser checks for upload resizing, preview, invalid upload preservation, queue/Dashboard rendering, completion-drawing separation, cancel/remove/save, actual offline copy reopening, admin undo and mobile/reload persistence. Existing job-form regressions passed. Live API v24 rejects unsafe part photos without changing public shop data. Build and whitespace checks passed.

# v1.16.7 validation

Passed: 27 backend cases; both-edition drawing workspace checks confirming no beta tab/panel for visitors or admins, unknown beta navigation ignored, public DWG/DXF/SVG placement, offline drawing conversion, bounds, stock recording/undo and mobile layout; both-edition job completion regressions. Build and whitespace checks passed. Server deployment changes only shaped-remnant error guidance; inventory rules and stored data are unchanged.

# v1.16.6 validation

Passed: 27 shared backend tests, including public submission validation, admin-only inbox/deletion, safe backup/import, legacy backup preservation, portable/public-data exclusion, simulated save conflicts and inbox capacity. Both editions passed feedback browser checks for form validation, submission, admin login, literal text rendering, refresh/deletion, actual offline-download privacy, logout clearing and mobile light/dark layout. Job-form and Settings spacing regressions passed. Live API v22 rejects unauthorized inbox access and invalid submissions; public shop data was unchanged by these verification requests. Build and whitespace checks passed.

# v1.16.5 validation

Passed: 26 shared backend tests, including job revision defaulting, invalid-input atomic rejection, edits, priority preservation, older-client edits, backup/import and report undo. Both editions passed job-form checks for default revision, whole-number validation, creation/edit persistence, Dashboard/queue display and mobile fit, plus ordering/priority and portable-backup regressions. Live API v21 returns revision defaults and rejects invalid revisions without changing public shop data. Build and whitespace checks passed.

# v1.16.4 validation

Documentation/release change only. Passed supported-edition build, What’s new browser checks in both editions, README app-workflow structure, relative-link and credential-omission checks, and whitespace checks. No runtime, ownership, account or database changes.

# v1.16.3 validation

Documentation/release change only. Passed: supported-edition build; README relative links and credential-omission checks; What’s new browser checks in both editions; isolated rebuild from the handoff source file set, producing the exact website with active deployment workflows included; whitespace checks. No ownership, permission, credential, production database or server changes were made.

# v1.16.2 validation

Passed in both editions: existing job form checks; measured job-editor/requirements gaps at 1440, 1024 and 390 pixels in light and dark themes (22px desktop, 17px mobile); input spacing and no horizontal overflow; requirements copy excludes SVG and whole-inch rounding. Existing Settings and Dashboard spacing browser checks also passed. No backend or data-rule changes.

# v1.16.1 validation

All 37 verification commands were exercised. Outdated sidebar, public-action and release-version expectations were corrected; affected tests passed on rerun. No unresolved test failures remain. The final generated release also passed the focused checks below.

- Shared backend: 25/25 cases, including required job fields, fraction rejection, material choices, CAD references and inch rounding, metadata retention, backup/import, conflict-safe undo, forged admin rejection and atomic whole-stock completion (including simulated database conflicts).
- Both editions: job form requirements, decimal validation, SVG sizing and unit changes, selected drawing persistence, required editor identity, approval metadata, unsafe SVG rejection without execution, offline example image, dialog keyboard/mobile behavior.
- Both editions: job-only completion drawings, missing-drawing skip, visitor stock requirement, authenticated admin shortcut, placement, stock/completion atomic recording and admin undo.
- Regressions: real DWG conversion and byte preservation, DXF/ARC/complex outline parsing, public placement and stock previews, inventory/materials, mill/feeds editing, password cases, backup/offline HTML, notes, queue ordering, themes/mobile layout, visitor counters and What’s new.
- Release integrity: root Pages entrypoints equal canonical generated builds; highlights meet length/count rules; git diff whitespace check passed.
- Live API v20: workspace readable, forged admin completion rejected, missing required material rejected; public database contents unchanged by validation checks.

Rollback source is preserved on the exact baseline and metadata-compatible backup branches. Production inventory was not modified for testing. CAD scale and the intended view require user verification; non-CAD attachments do not calculate dimensions. Existing storage limits still apply.
