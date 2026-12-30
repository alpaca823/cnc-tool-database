# Instructions for AI maintainers

Read this file before editing. Follow the user’s latest instructions.

## Scope

- Maintain both supported editions: local HTML and GitHub Pages/Supabase.
- Keep Google Apps Script archived. Do not rebuild or deploy it.
- Keep Beta Testing OFF. Restore its tab or add beta features only when the user explicitly asks.
- Preserve existing shop data, credentials, backup compatibility and the mentor notice.
- Do not transfer ownership or change account access unless asked.
- Keep local/offline data independent from shared data. Do not imply they synchronize.
- Keep `config.js` limited to the public project URL and publishable key. Never expose passwords, private tokens or server keys in README files, client configuration or work logs. Preserve case-insensitive admin accounts, the permanent default login and legacy additional passwords. Require admin authentication for account management; never expose credential hashes or usernames publicly. Editing/removing accounts must revoke their sessions.

## Edit the source, then build

- Edit shared markup in `cnc-local/app-shell.html`, styles in `workspace.css`, UI in `workspace-ui.js` and related JS modules.
- Edit canonical data rules in `cnc-local/local-core.js`.
- Edit shared API transport/handlers in `cnc-pages`. Use the existing authentication and storage design.
- Run `python build-both.py`. Do not hand-edit generated HTML or `engine.mjs`.
- Create mills only through Mills. Feeds & Speeds must select registered mills.
- Store cutting distances in inches and rates in inches/minute. Preserve legacy metric-backup conversion. Stepover is percentage-only: greater than 0 and at most 100% of mill diameter. Do not present or interpret it as an inch distance. Preserve legacy distances; convert only when a known diameter makes the conversion valid.

## Preserve access and data rules

- Let visitors manage Job Queue items, record material cuts and report broken mills. Log these actions. Only admins may undo them. Block undo if it would overwrite later edits.
- Protect mill/material/library/settings/note administration with admin authentication. Keep stock previews public.
- Require job material (saved material or Other), positive decimal thickness, Added / edited by and Approved by. Keep revision numbers editable; do not auto-increment them.
- Timestamp new jobs automatically and preserve their original date on edits/undo. Date sorting changes only the view; never invent missing historical dates or change planned order.
- Derive job length/width from selected CAD bounds, rounded upward to whole inches. Require a valid part photo when saving a new or edited job. Let existing photo-less jobs remain visible and allow status actions and undo without requiring a photo. Keep part photos separate from CAD geometry and drawing attachments.
- For job completion, list only that job’s drawings when recording stock. Everyone may instead complete without stock/drawing selections. Bulk completion must be atomic, version-checked, logged and leave inventory unchanged; only admins may undo. Preserve In queue/In process/Done stages, original submitted dates and completion timestamps. Reopening clears completion time; do not invent unknown historical dates. Timesheet CSV uses UTC timestamps and elapsed submission-to-completion hours, not machining time. Add jobs only through the Job Queue button, which scrolls to the form; keep the Dashboard Add cut button removed.
- Save stock changes and job completion atomically, with conflict-safe admin undo.
- Keep material thresholds per stock entry. Preserve source thresholds during cuts; do not copy them to new remnants.
- Let anyone submit feedback. Restrict inbox reads/deletion to admins. Clear private inbox data on logout. Include feedback only in admin JSON backups; preserve the inbox when importing an older backup without it. Exclude it from portable HTML/public data.
- Keep drawing download totals server-side and admin-only. Count only successful dedicated Download-button requests. Exclude previews, background reads and offline downloads. Collect no names, IPs or visitor identifiers. Never include totals in public data, inventory backups, portable HTML or local storage. Clear private totals on logout. Keep analytics private and separate; only an actual queued-to-In-process transition changes the inventory revision, atomically with its successful download count.

## Verify and release

- Test the behavior that changed in both editions. Use `python verify-both.py` for broad changes. Record actual results and unresolved failures.
- Do not modify real shop inventory or inflate real download counts for tests. Use isolated fixtures or rolled-back database probes.
- Increment `cnc-local/VERSION` for every released update. Keep both editions synchronized.
- Update root `CHANGELOG.md` accurately. Never invent fixes.
- Add 1–3 factual highlights to `cnc-local/whats-new.json`, each at most 100 characters.
- Update applicable documentation and `TEST-RESULTS.md`.
- Run `python package-both.py --public-release` for public packages. Never replace a numbered ZIP with different contents.
- Deploy the shared API when server code changes. Publish the generated website through GitHub Actions. Verify the actual deployment and live version before claiming it is live.
- Preserve others’ commits. Fetch and integrate remote changes; never force-push over their work.
- Follow `ROLLBACK.md` if reverting. Preserve live data and current privacy/access requirements.

## Required AI work log

- Use root `AI-WORK-LOG.md` for every task that changes this repository.
- Start an entry before editing. State the requested change, release version and status.
- Update your own entry with changed files/behavior, exact checks/results, deployment results and any remaining work.
- If a check or deployment is pending, say so. Mark completion only after verification.
- Do not invent historical entries, fixes, test results or deployment success.
- Do not rewrite another assistant’s entries. Do not log secrets, tokens, personal feedback, names/IPs or production data.
- Keep the work log separate from the short user-facing What’s new notes and release history.

Mobile layout: Settings offers Comfortable (larger mobile touch targets) and Classic (the prior mobile spacing). Remember the choice per browser, independently of theme. Keep both layouts functional and preserve all job features in Classic.

Repeated rectangle cuts on a single shaped remnant update its existing record and footprint. Hide exhausted cut-source entries proven by unchanged cut history from Materials/Inventory/alerts; retain their records in backups for undo. Never hide unrelated out-of-stock entries or delete shop history. Multiple identical sheets still split a newly cut remnant from uncut stock.

Ask before starting a queued job from its Download button. Download and start moves it to In process with logged admin undo. Download only records its private count without changing status. Previews/background reads and failures do not start jobs; Done jobs remain Done. Shared count/status changes must use the private atomic download-start RPC; repeated downloads count without changing inventory revision. Offline downloads start local jobs without analytics. Always show all three stage counters in Job Queue and Dashboard on both mobile layouts, including empty stages.

Keep shared job status changes on the service-only transaction in `cnc-pages/supabase/job-status.sql`. Return the saved status fields, preserve stale-edit checks and atomic undo history, and update the queue without reloading inventory.

Shared workspace revalidation may reuse the public snapshot only when its revision matches. Invalidate after writes and preserve authorization on grouped admin reads. Navigation and search should render the active page.

Use the shared section reveal helper for forms opened by buttons and respect reduced-motion preferences.

Keep Material (A–Z) sorting within status groups and leave the stored cutting order unchanged. Bulk start checks all selected job versions before an atomic save and logs each transition for admin undo.

Keep shared state patches service-only, generated from validated state, and applied atomically against the exact inventory revision. Preview and sizing reads may fetch a single file only if attached to a current job.

For new stock placements, save one four-corner rectangle. Keep manual inch dimensions, quarter turns, slider and exact rotation available. Preserve existing irregular cutouts and original attachments. Reuse the saved job size only for the matching sizing drawing. Validate the complete sheet again before committing.

Keep the shared start page small. Publish all generated on-demand assets alongside the website, retain integrity checks, and test standalone offline exports without a network.

Keep public workspace reads on the service-only projection in `lean-reads.sql`. Read and validate drawing metadata without transferring file contents, and preserve date recovery and exhausted-remnant rules. Do not write a projected snapshot back. Download confirmation must recheck the job/attachment and count atomically with any job start.

Tab thickness in Feeds & Speeds is optional and stored in inches. Preserve its saved value when older clients omit the field on edit. A blank field clears the value. Include it in both the shared workspace snapshot and portable backups.

Report history & undo in Settings is a collapsible admin panel. Store only the open or closed preference in the browser and preserve undo authorization and saved reports.

The iOS 17+ SwiftUI client lives in ios/CNC. Keep the public API URL and publishable key aligned with config.js. Use revision-aware snapshots and version-checked job actions. Never connect it to offline HTML or embed privileged credentials. Run the iPhone workflow for native changes and bump the Xcode version for each native release. Test changes with fixtures. Simulator builds cannot install on a phone. Distribution requires Apple signing.
