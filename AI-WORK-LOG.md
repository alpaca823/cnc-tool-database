# AI work log

Record repository-changing AI tasks here. This log starts with v1.16.11; older work is documented in CHANGELOG.md and TEST-RESULTS.md. Do not backfill unverified history.

Copy this format for a new task:

```text
## YYYY-MM-DD — short task title
- Version:
- Status: In progress / Blocked / Complete
- Requested:
- Changed:
- Verification: exact checks and results
- Deployment: actual outcome, or Pending / Not needed
- Remaining:
```

## 2026-12-05 — Stepover and direct AI maintenance instructions
- Version: 1.16.11
- Status: Complete
- Requested: Add stepover to mill settings; make AGENTS.md direct and provide a place for AI work records.
- Changed: Optional stepover in inches in cutting-setting validation, editing, results and saved cards; legacy metric conversion and older-client preservation. Rewrote AGENTS.md as direct rules, created this log, added the CLAUDE.md shared-rule bridge and included these files in source packages.
- Files: `cnc-local/local-core.js`, `app-shell.html`, backend/browser tests, AI instruction/log files, packaging and release metadata; generated supported-edition outputs rebuilt.
- Verification: 31 backend cases passed. Existing plunge/mist and Feeds & Speeds admin browser checks passed. New stepover browser checks passed in both editions after correcting the test’s seeded option-list setup.
- Deployment: Supabase API v27 deployed; live invalid-stepover validation passed with shop data unchanged. GitHub Pages [run 47589301667](https://github.com/alpaca823/cnc-tool-database/actions/runs/47589301667) succeeded. The live v1.16.11 website matched the exact generated build; stepover controls were present and Beta Testing remained off.
- Remaining: None.

## 2026-12-05 — Percentage-only stepover
- Version: 1.16.12
- Status: Complete
- Requested: Show and enter stepover only as a percentage, not an inch distance.
- Changed: Percentage-only input/results/cards, validated above 0 and up to 100. Added a separate percent field so legacy distances are never relabeled. Known-diameter conversions are displayed safely; unconvertible original values stay preserved in backups until replaced. Updated current instructions and release notes.
- Verification: 32 backend cases passed, including percentage bounds, backups, older-client protection and metric/legacy conversion. Both-edition stepover browser checks passed; existing plunge/mist and admin mill-setting browser regressions passed.
- Deployment: API v28 deployed; live percentage validation and legacy-field exclusion verified with shop data unchanged. Manual GitHub Pages [run 47901141897](https://github.com/alpaca823/cnc-tool-database/actions/runs/47901141897) succeeded. Live v1.16.12 matched the exact generated build, with percentage-only stepover controls and Beta Testing off.
- Remaining: None.

## 2026-12-05 — Job Queue date-added sorting
- Version: 1.16.13
- Status: Complete
- Requested: Sort the Job Queue by date added.
- Changed: Added immutable job creation timestamps, recovery from original creation reports, date labels and oldest/newest views. Missing dates remain unknown and sort last. Sorted views disable move controls; planned order and Dashboard ordering remain intact. Updated source validation, UI, tests, current instructions and release notes.
- Verification: 33 backend cases passed. Both-edition date sorting/filter/order/offline/mobile checks passed, plus existing cut-order and public-planning/undo regressions.
- Deployment: API v29 deployed; live read-only job/date consistency and public-data privacy checks passed. No production jobs were created or changed. Initial Pages run 47968948383 failed artifact lookup; fresh manual [run 47969096197](https://github.com/alpaca823/cnc-tool-database/actions/runs/47969096197) succeeded. Live v1.16.13 matched the exact generated build and Beta Testing remained off.
- Remaining: None.

## 2026-12-07 — Separate admin accounts
- Version: 1.16.14
- Status: Complete
- Requested: Add admins with their own username and password rather than only additional shared-login passwords.
- Changed: Separate hashed admin account credentials; case-insensitive unique usernames and login; private Settings account creation/edit/reset/removal; cross-request session revocation; preserved default and legacy-password logins. Accounts stay out of public data and exports. Updated both canonical editions, shared handler/transport, instructions and release metadata.
- Verification: 34 shared backend cases and 21 credential stress cases passed; separate-account browser checks passed in both editions. The broad run passed 42/44 commands; corrected the stale removed-Beta assertion and Notes login-loading race, both corrected tests passed on recheck (all 44 commands covered). Live v30 checks passed for private account-list shape, forged-access denial, case-insensitive default login/logout and unchanged shop data (no production account created).
- Deployment: Supabase API v30 deployed and live checks passed. GitHub Pages [run 47981879782](https://github.com/alpaca823/cnc-tool-database/actions/runs/47981879782) succeeded. Live v1.16.14 matched the exact generated HTML with Admin accounts present and Beta Testing absent.
- Packages: Public local, GitHub Pages and source archives created for v1.16.14 and contents verified.
- Remaining: None.

## 2026-12-07 — Accept construction lines in drawings
- Version: 1.16.15
- Status: Complete
- Requested: Allow construction and isolated lines in drawing uploads.
- Changed: Shared frontend parser now ignores DXF/DWG XLINE/RAY guides, Construction/Centerline layers, disconnected straight guides and dangling branches when deriving actual part outlines. Updated sizing/placement feedback and drawing help; original attachment bytes preserved. Beta Testing stays off.
- Verification: 10 parser cases passed. New both-edition construction-line browser checks passed (upload, accurate job size, original bytes, drawing reuse, actual stock cut, mobile). Existing job-form, DWG/offline bytes and public placement/undo browser regressions passed in both editions. Build and whitespace checks passed.
- Deployment: GitHub Pages [run 48184194987](https://github.com/alpaca823/cnc-tool-database/actions/runs/48184194987) succeeded. Live v1.16.15 matched the exact generated build; Beta Testing absent. Shared API unchanged; no server deployment needed.
- Packages: Local, Pages and source v1.16.15 archives created and checked.
- Remaining: None.

## 2026-12-10 — Job workflow and timesheet
- Version: 1.17.0
- Status: Complete
- Requested: In-process jobs, grouped headers, bulk completion, UTC timesheet CSV, public no-stock completion, scrolling, Dashboard Add cut removal, mobile improvements with Classic fallback, AI-maintainer updates and existing-remnant/obsolete-sheet cleanup.
- Changed: All requested workflow controls, server-side lifecycle timestamps, atomic version-checked batches, per-browser Comfortable/Classic layouts and in-place cuts on single shaped remnants. Exhausted cut ancestors are hidden from stock lists/alerts, retained in history/backups for undo; genuine out-of-stock entries stay visible. Updated AGENTS.md, CLAUDE.md, READMEs and release metadata. Beta stays off.
- Verification: 37 backend cases passed, including batch rollback/stale rejection, lifecycle backups/undo, in-process stock undo and in-place shape restoration. New both-edition workflow/mobile/Classic persistence checks passed before the stock follow-up. Broad suite passed 45/46 commands; adjusted the remaining report test to select Active jobs explicitly now that All jobs is the default; recheck passed. Final both-edition stock workspace, public placement, job completion, mobile/Classic/workflow/cleanup and material alerts plus local raw-material rechecks passed. Build and whitespace checks passed.
- Deployment: API v32 deployed with lifecycle and remnant changes; live read-only and invalid-request checks passed without changing shop jobs or stock. GitHub Pages [run 48473063165](https://github.com/alpaca823/cnc-tool-database/actions/runs/48473063165) succeeded. Live v1.17.0 matched the exact generated HTML; Classic layout/export controls present, Dashboard Add cut and Beta absent. Live read-only cleanup detection identified 3 obsolete entries; no shop data was deleted.
- Packages: Local, Pages and source v1.17.0 archives built and verified.
- Remaining: No requested workflow work. Known backend resource-limit issue from the prior scan remains a separate task.

## 2026-12-10 — Download-started jobs, visible stage headers and performance
- Version: 1.17.1
- Status: Complete
- Requested: Successful job drawing downloads start queued jobs, visible mobile/Desktop stage headers in Job Queue, faster website operation, and remove the specified zero-quantity Lexan stock entry.
- Changed: Queued jobs start on successful drawing Downloads; status/report/counter changes use a service-only atomic SQL function. Done jobs stay done and repeated downloads only count. Offline starts have no analytics. Added persistent 3-stage counters/filters to mobile/desktop Queue and Dashboard. Shared state validation is cached per request only; general saves return row ID only, and download transitions upload job/report only. Updated AI-maintainer and edition docs.
- Verification: 38 backend cases passed; new both-edition download-start/mobile-header checks passed. SQL service-role probes verified start/count atomicity, duplicate requests and stale versions, with full rollback and zero probe rows left. Browser roles cannot execute the new function; issue checks found no warnings. Synthetic 5.6 MB benchmark: 8 validations/289 ms before, 1/41 ms after (processing only, not end-to-end latency). Broad run passed 45/46 commands initially. The drawing regression expected no download audit event. Corrected the expected count and verified the test in both editions.
- Deployment: Additive download-start SQL function installed and tested. API v33 passed live workspace, privacy and invalid-download checks. GitHub Pages [run 48576007717](https://github.com/alpaca823/cnc-tool-database/actions/runs/48576007717) succeeded. The live v1.17.1 HTML matched the build and both stage headers were present.
- Shop cleanup: The requested single empty Lexan stock entry was removed with quantity/version/revision guards. Its initial API delete failed without saving; a targeted SQL update succeeded and confirmed all other data unchanged. This was user-requested maintenance, not a test.
- Packages: Local, Pages and source v1.17.1 archives built and verified.
- Remaining: Larger attachment-storage separation remains a future optimization.

## 2026-12-10 — Job Queue header placement
- Version: 1.17.2
- Status: Complete
- Requested: Make the status header visible on opening Job Queue.
- Changed: Moved the three status filters directly below the queue title. Entering Job Queue scrolls to the top.
- Verification: Both editions passed the download/status browser test, including first-screen visibility in both mobile layouts, actual sidebar navigation and scroll reset. Build and whitespace checks passed.
- Deployment: GitHub Pages run 48576377721 succeeded. Live v1.17.2 matched the build with the queue status above the filters. Shared API unchanged.
- Packages: Local, Pages and source v1.17.2 archives built and verified.

## 2026-12-10 — Faster job status changes
- Version: 1.17.3
- Status: Complete
- Requested: Reduce the wait for Start job and Reopen.
- Changed: Start, return to queue and reopen use one service-only database call and update just the saved job status in the browser. Stock, undo and stale-version checks are preserved.
- Verification: 38 backend checks and the both-edition workflow browser test passed. Verified one browser request per action, SQL rollback, stale rejection, undo snapshot and restricted permissions. Live API rejected nonexistent jobs. Download-start and public planning/undo browser regressions passed. Build and whitespace passed.
- Deployment: SQL function and API v34 are live. Pages run 48579927532 passed and public v1.17.3 HTML matched the build.
- Packages: Local, Pages and source archives built and verified.

## 2026-12-10 — Workspace-wide responsiveness
- Version: 1.17.4
- Status: Complete
- Requested: Make the website more responsive across screens.
- Changed: Active-page navigation and search rendering, shared workspace/feeds startup snapshot, revision-only reuse of unchanged public data, background reads outside the write queue, and grouped protected admin panel reads.
- Verification: 39 backend cases and the final shared browser integration passed. Live API served a 53-byte unchanged response versus 657,226 bytes for the full snapshot in one check. Invalid sessions were rejected by both grouped admin routes. Broad verification passed 47/47 commands.
- Deployment: API v35 is deployed and checked. Pages run 48581425891 succeeded and live v1.17.4 matched the build.
- Packages: Local, Pages and source archives built and verified.

## 2026-12-10 — Drawing download choice and mobile controls
- Version: 1.17.5
- Status: Superseded
- Requested: Continue performance improvements, improve mobile controls, ask before starting a job on download, and animate the scroll to forms and sections opened by buttons.
- Changed: Queued drawing downloads offer Start, Download only, and Cancel. Added smooth section reveals with reduced-motion support and larger mobile drawing controls. Download-only requests keep the workspace cache, drawing reads leave the write queue, and decoding, thumbnail loading and preflight caching reduce repeated work.
- Verification: Both-edition prompt check passed for Cancel, Download only, and Download and start. Backend and build checks passed. A synthetic 4 MiB conversion measured 1,361 ms versus 62 ms median over five runs. Live API v36 confirmed preflight caching and rejected invalid download requests. Broad suite passed 46/47. The Notes browser check timed out during one run and passed on an isolated rerun. v1.17.6 addresses the scrolling race.
- Deployment: Shared API v36 is deployed. Pages run 48665765455 succeeded and the live v1.17.5 HTML matched the build. Superseded by the follow-up before packaging.

## 2026-12-10 — Form scrolling follow-up
- Version: 1.17.6
- Status: Complete
- Requested: Preserve smooth scrolling when opening forms and their immediate usability.
- Changed: Focus fields before moving the page. Keep fully visible forms stationary and scroll smoothly to offscreen forms.
- Verification: The Notes and Job Queue workflow tests passed in both editions, including smooth and reduced-motion paths. The drawing-choice check also passed on the final build.
- Deployment: Pages run 48666412979 succeeded and the live HTML matched the build. Shared API v36 unchanged.
- Packages: Local, Pages and source archives built and verified.

## 2026-12-11 — Job Queue material sort, required photo and bulk start
- Version: 1.17.7
- Status: Complete
- Requested: Sort jobs by material, require a part image, mark selected jobs in process, and scan for errors.
- Changed: Added Material (A–Z) within status groups, required the part photo on the job form and server save route, and added atomic bulk start with version checks and undo. Preserved existing photos and status actions for legacy jobs.
- Verification: 40 backend cases passed, plus both-edition workflow and photo tests. Live empty selection and missing photo probes rejected safely. Broad suite passed 47/47 commands.
- Error scan: Last 24 hours showed five REST PATCH 500s for cnc_state and five Postgres statement timeouts. The state record is roughly 9.8 MB, a likely contributor. The logs do not identify specific job actions. Health, performance and security checks had no warnings. The latest 12 Pages deployments succeeded.
- Deployment: API v37 deployed. Pages run 48705495378 succeeded and the live v1.17.7 HTML matched the build.
- Packages: Local, Pages and source archives built and verified.

## 2026-12-11 — Smaller saves and direct drawing reads
- Version: 1.17.8
- Status: Complete
- Requested: Continue speeding up the shared website.
- Changed: Applied compact state patches through a service-only revision-checked transaction. Preview, sizing and placement drawing reads use a direct attached-file lookup. Backups and app validation stay on the canonical engine.
- Verification: 41 backend cases passed. A note save in a 4 MiB attachment fixture sent 303 bytes instead of roughly 5.6 MB. Rolled-back SQL probes confirmed patch accuracy, stale rejection and permissions. Live drawing-read median was 0.415 s versus 1.527 s, three requests each; no download activity was counted. Broad suite passed 47/47 commands. Supabase checks returned no warnings.
- Deployment: Compact-state SQL and API v38 deployed. Pages run 48866000121 succeeded and live v1.17.8 matched the build.
- Packages: Local, Pages and source archives built and verified.

## 2026-12-11 — Rectangular stock placement, rotation and startup performance
- Version: 1.17.9
- Status: Complete
- Requested: Place a square or rectangle on stock, simplify rotation and improve speed in both supported editions.
- Changed: Reworked stock-beta.js, cut-completion.js, workspace-ui.js and workspace.css for one editable four-corner stock cut with quarter turns, a slider, exact angles and touch dragging. Kept old cutouts, attachment bytes, conflict checks and complete-sheet validation. Matching job sizes skip CAD reads. job-form.js reuses measurements on unit changes.
- Changed: Updated app-shell.html, the DWG reader and worker, both build scripts, the Pages adapter and publish workflow to load large shared assets on demand with integrity checks for code-bearing files. Local copies remain self-contained. Updated the browser fixtures and tests, release metadata, generated outputs, instructions and guides. No API or database changes.
- Verification: Full suite passed 47/48 commands, including 41 shared backend cases. The cut-order export timed out and passed in isolation on the finished build. Integrity, syntax and whitespace checks passed. See TEST-RESULTS.md for isolated load and placement measurements.
- Deployment: GitHub Pages run 48919078464 succeeded. The default live page and versioned URL matched the build, including the preview, offline template, drawing example and DWG decoder. No Supabase release was needed.
- Packages: Local, Pages and source ZIPs produced by the public release packager.
- Remaining: None.

## 2026-12-11 — Drag-to-rotate corner handles
- Version: 1.17.10
- Status: Complete
- Requested: Drag a corner around the rectangle to rotate it on the stock canvas.
- Changed: Added four stock canvas rotation handles. Dragging a handle rotates around the starting center and updates the angle field and slider. Updated guides, release metadata and both generated editions.
- Verification: Both-edition rectangle placement, stock-beta, public drawing placement and cut completion browser commands passed. Build, syntax and whitespace checks passed.
- Deployment: Pages run 48929535855 succeeded. The live site, preview, and all three on-demand assets matched the generated build. Supabase API unchanged.
- Packages: Local, Pages and source ZIPs built and verified.
- Remaining: None.

## 2026-12-11 — Faster Feeds & Speeds lookups
- Version: 1.17.11
- Status: Complete
- Requested: Make Feeds & Speeds load faster.
- Changed: The shared snapshot includes public feed values and reuses workspace photos. The browser opens results from a current snapshot, checks revisions after expiry, and keeps a fallback for older backends. Offline results still read local data. Grouped mill/material options now use one pass.
- Verification: 42 backend cases and the two-edition Feeds & Speeds browser check passed. Production values, image fallbacks and the revision-check timing were verified read-only. Broad suite passed 48/48 commands.
- Deployment: API v39 active. Pages run 48929982759 succeeded. The live HTML, offline template, preview and drawing assets matched the build.
- Packages: Local, Pages and source ZIPs built and verified.
- Remaining: None.

## 2026-12-12 — Keep the Materials heading below the sticky header
- Version: 1.17.12
- Status: Complete
- Requested: Fix the hidden desktop Materials heading after scrolling through Done jobs and selecting Lexan. Add a regression test for the sequence.
- Changed: Reset vertical scroll when entering Materials after rendering it. Keep same-page selection and mobile detail scrolling. Added materials-heading.browser.cjs for the reported desktop sequence.
- Verification: Reproduced heading occlusion on v1.17.11. Fixed both-edition regression, offline Materials suite and both-edition Job Queue workflow passed. Build, syntax and whitespace checks passed.
- Deployment: Pages run 49034781036 succeeded. The live default and versioned URLs and offline template matched the generated build. No API deployment or production record changes.
- Packages: Local, Pages and source ZIPs built and verified.
- Remaining: None.

## 2026-12-12 — Prevent the desktop material selection scroll jump
- Version: 1.17.13
- Status: Complete
- Requested: Keep the Materials title visible when switching directly from Aluminium to Lexan, retain the sidebar fix, and verify the deployed page without shop writes.
- Changed: Gate material detail auto-scroll on a narrow viewport and a coarse primary pointer. Keep the sidebar scroll reset. Extend the desktop heading regression for direct selection at 880 px and 1440 px.
- Verification: Reproduced clipping in the fixture and on the live v1.17.12 site at 880 × 475 using read-only data. The expanded regression passed in both editions and the offline Materials suite passed.
- Deployment: Pages run 49036506500 succeeded. Live Chrome verified Aluminium → Lexan at 880 × 475, 880 × 650 and 1440 × 800. Scroll stayed at 0. The heading stayed at y=90 or y=93 while the header ended at y=68. Only public snapshot reads reached the production API. Live HTML and offline template matched.
- Packages: Local, Pages and source ZIPs built and verified.
- Remaining: None.

## 2026-12-12 — Browser tab and desktop shortcut logo
- Version: 1.17.14
- Status: Complete
- Requested: Use the supplied blue CNC logo for browser tabs and website shortcuts.
- Changed: Retrieved and verified the original transparent PNG from the supplied Drive link. Generated four icon sizes, embedded the offline favicon, and added the shared app manifest and Pages asset publishing.
- Verification: Matched original Drive checksum. Both edition builds passed. Chromium parsed the manifest and decoded the four shared icon sizes and the embedded offline favicon.
- Deployment: Pages run 49044660066 succeeded. Live HTML, icon files, manifest and offline template matched the build. Chromium parsed the deployed manifest and decoded the icons.
- Packages: Local, Pages and source ZIPs built and verified.
- Remaining: None.

## 2026-12-12 — Reduce Supabase data transfer
- Version: 1.17.15
- Status: Complete
- Requested: Lower Supabase egress, starting with ordinary workspace loads and drawing downloads.
- Changed: Added service-only lean workspace and job drawing reads with transaction-checked download counts and optional job start. Preserved offline behavior, backups, historical job dates and remnant filtering.
- Verification: All 49 verification commands passed. Rolled-back SQL tests confirmed privileges and download behavior. Measured 9,916,903 versus 534,873 bytes uncompressed for the database workspace read. Public API response matched before and after.
- Deployment: SQL functions installed and API v40 active. Pages run 49066574343 succeeded. Both live site URLs and the offline template matched the build. Chromium loaded the Job Queue using only public snapshot requests. No real cuts or download counts were changed.
- Packages: Local, Pages and source ZIPs built and verified.
- Remaining: None.

## 2026-12-15 — Tab thickness in Feeds & Speeds
- Version: 1.17.16
- Status: Complete
- Requested: Add tab thickness to Feeds & Speeds.
- Changed: Added an optional positive decimal tab thickness in inches to the Feeds & Speeds editor, results and settings cards. Included it in the shared workspace snapshot and backups, with metric conversion and preservation on older-client edits.
- Verification: All 44 backend cases passed. Both-edition tab thickness and stepover browser checks and offline plunge and coolant checks passed. The deployed API returned existing settings in a read-only check.
- Deployment: API v41 active. Pages run 49685435627 succeeded. The default and versioned live site and the offline template matched the generated build.
- Packages: Local, Pages and source ZIPs built and verified.
- Remaining: None.

## 2026-12-18 — Collapsible report history
- Version: 1.17.17
- Status: Complete
- Requested: Let admins hide Report history & undo.
- Changed: Made Report history & undo collapsible in Settings. It starts open and stores the open or closed preference in each browser. Undo rules and saved history are preserved.
- Verification: Both-edition report history and Settings spacing browser checks passed. Both builds and whitespace checks passed.
- Deployment: Pages run 50345383374 succeeded. The default and versioned live site and the offline template matched the generated build.
- Packages: Local, Pages and source ZIPs built and verified.
- Remaining: None.

## 2026-12-30 — iPhone app
- Version: 1.17.18
- Status: In progress
- Requested: Make an iPhone app sharing the website database.
- Changed: Added ios/CNC SwiftUI app, Xcode project, shared public API client, fixture checks and iPhone workflow. Job status updates use original versions and require confirmation. Stock stays unchanged. Added read-only inventory, shape previews, feeds and notes. Updated release files, README, agent guidance, packaging and browser builds.
- Verification: GitHub run 52659781174 passed Swift fixture checks for snapshots, alerts and four job payloads, parsed the SwiftUI source and decoded live public workspace plus revision recheck. No production writes. All 44 backend tests passed. Both editions passed the What's new browser test. Xcode project references, API connection alignment and eight project ZIP files checked against source.
- Deployment: Pages run 52659855598 passed. Live default URL, release URL and offline template matched the v1.17.18 files byte for byte. API unchanged.
- Remaining: GitHub macOS job 162965244773 compiled the native iOS Simulator app and uploaded artifact 18203412636 successfully. Local artifact download returned HTTP 403. Native interactions remain untested because this Linux workspace lacks Simulator. Physical installation or TestFlight requires Apple signing. Job creation, drawings, stock changes and admin tools remain on the website.
