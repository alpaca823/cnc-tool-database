# CNC Database — shared website

GitHub Pages hosts the interface. Supabase stores the shared inventory, jobs, drawings, settings and protected admin records. Visitors browse without an account; use the shop’s admin access for protected actions. The browser receives only a public connection key, never the server’s service-role key.

The offline HTML and `preview.html` use browser-only storage and do not sync with the shared database. The main website already has an existing project: retain it for routine updates and ownership handoff.

## Maintaining the existing site

Read the repository’s [main README](../README.md) for Codex/Claude Code instructions, build/release commands and the team transfer checklist. Edit canonical files in `cnc-local`, then run `python build-both.py` from the repository root.

The active workflows are `.github/workflows/pages.yml` and `.github/workflows/deploy-database.yml` at the repository root. Copies in this folder’s `workflows/` are reference templates; do not overwrite the active Pages workflow with an older template. The build also refreshes the root HTML files used by Pages.

Publish the generated `dwg-runtime.json`, `drawing-example.png` and `offline.html` from `cnc-pages/public/` alongside `index.html`. They load on demand for DWG conversion, the drawing example and portable exports. The website verifies the decoder and template against the build’s SHA-256 hashes. Offline exports contain their own decoder and example image.

Push reviewed frontend changes to `main` to publish. If shared backend code changed, also run **Actions → Deploy shared database API**. Its repository secrets are `SUPABASE_ACCESS_TOKEN` and `SUPABASE_PROJECT_REF`. Supabase supplies the Edge Function’s server credentials. The existing API uses custom admin authentication with platform JWT verification disabled; preserve that design when deploying.

Root `config.js` contains the public Project URL/key and is copied into the shared build. `CNC_ALLOWED_ORIGINS` is the Edge Function secret for allowed browser origins (comma-separated, without a repository path). Update it when moving to a team GitHub Pages address. A GitHub transfer does not transfer the Supabase project or its management access.

## Setting up a separate installation

Use these steps only for a new, independent database—not to update or hand over the current shop.

1. Create a Supabase project. In its SQL Editor, run `supabase/schema.sql` and `supabase/visitor-counter.sql` after reviewing their contents.
2. Set the two GitHub deployment secrets above using an authorized maintainer’s credentials. Keep tokens out of code and chat.
3. Put the new public Project URL/key in root `config.js`; configure `CNC_ALLOWED_ORIGINS` for the new website.
4. Build, deploy the API with the database workflow, and publish with Pages set to GitHub Actions. Check both workflows succeed and test the site with isolated data.

JSON imports replace shared shop data; export a backup first. Offline downloads are independent snapshots and exclude passwords. Billing, project access and recovery contacts belong in the team’s private records. See the [Supabase transfer guide](https://supabase.com/docs/guides/platform/project-transfer) before changing project ownership.

## Feedback

Use **Send feedback** in the sidebar to submit a message with an optional name. Only logged-in admins can read, refresh or delete messages under **Settings → Feedback inbox**. Feedback stays with the installation where it was submitted. Admin JSON backups include the inbox; portable HTML snapshots exclude it. Importing an older backup without feedback leaves the existing inbox intact.

## Drawing download tracking

Admins can open **Job Queue → Drawing download activity** to see each current job’s drawings, successful Download-button request count and last request time. Tracking starts with v1.16.9; earlier activity is not backfilled. Previews, drawing sizing/placement reads and offline downloads are excluded. These are served requests, not confirmation that the browser saved a file.

Totals are stored only in `cnc_drawing_downloads`, separate from inventory state. The table and its atomic increment/read functions are accessible only to the server’s service role; the API checks app-admin authorization before returning totals. Only job/drawing IDs, count and last time are stored—no names, IP addresses or visitor identifiers. Totals are excluded from public workspace data, JSON backups and portable HTML, and are not reset by inventory imports. Deleted/detached job drawings are omitted from the current view; restoring the same IDs restores their view of existing totals.

For an existing installation, apply `supabase/drawing-downloads.sql` and then `supabase/download-start.sql` before deploying the updated API. New installations include it in `schema.sql`. The maintained production project was upgraded as part of this release.

Admins can edit **Low-stock alert at** on each material sheet entry through Materials or Inventory → Edit stock. Alerts apply to the piece count for that size/batch, with status shown in Materials, Inventory and the Dashboard. Blank means out-of-stock alerts only; new remnants do not inherit a source entry’s threshold.

Admins can create, rename, reset or remove separate logins in **Settings → Admin accounts**. Usernames and passwords are case-insensitive. Existing shared-login passwords remain available under Admin passwords. Account credentials are excluded from data exports; shared and offline accounts are independent.

Construction lines are allowed in drawings. XLINE/RAY guides, Construction/Centerline layers, isolated straight guides and dangling branches are excluded from part sizing and cut footprints. Keep a clear part outline; use guide layers for construction shapes that could otherwise look like a part. Original attachments are preserved.

Job Queue stages are In queue, In process and Done. Anyone can start/requeue jobs or finish without recording stock. Select active jobs and choose Mark selected done for atomic completion without stock changes. Admins can undo logged changes. Export job timesheet downloads all jobs as CSV with UTC submitted/completed dates and elapsed hours, not machining time. Unknown older dates are blank. Reopening clears the completion date. Add cut is in Job Queue and scrolls to its form; there is no Dashboard Add cut button.

Mobile layout: Settings offers Comfortable (larger mobile touch targets) and Classic (the prior mobile spacing). Remember the choice per browser, independently of theme. Keep both layouts functional and preserve all job features in Classic.

Choose **Place rectangle** in Materials or Inventory. Enter width and height in inches, or use a drawing to fill them in. Equal sides make a square. For a job’s sizing drawing, the starting size is the job’s rounded whole-inch size. Other CAD files use their measured bounds. Verify both dimensions, drag the middle to move it, or drag a corner handle around the center to rotate. The 90° buttons, slider and angle field also rotate the rectangle. Recording removes the entire rectangle, including any holes or gaps in the drawing. Original attachments and older cutouts keep their shapes.

A cut on a single shaped remnant updates that record. Cutting one of several sheets creates a separate remnant and leaves the other sheets intact.

Queued jobs ask whether to start on download. Download and start logs the status change for admin undo. Download only updates the private counter. Previews/background reads and failures do not start jobs; Done jobs remain Done. Shared count/status changes must use the private atomic download-start RPC; repeated downloads count without changing inventory revision. Offline downloads start local jobs without analytics. Always show all three stage counters in Job Queue and Dashboard on both mobile layouts, including empty stages.

Performance: shared engines cache validation only within one request, keyed by the raw saved state and invalidated by changes. Never share that cache across requests/admin sessions or enable it for offline storage. Save patches must check the revision and return only a success flag. Download-start merges only its job/report in SQL; no attachment payload is uploaded. Run `node cnc-pages/tests/performance.bench.cjs` for an isolated synthetic benchmark. Larger future gains require separating attachments from the main state record.

Apply `supabase/job-status.sql` before deploying v1.17.3 to an existing project. Start, return to queue and reopen use one service-only transaction and return status fields only. Keep revision checks and the undo report in that transaction.

The shared browser uses `getWorkspaceSnapshot` to recheck the public data revision after a short cache window. Changed data is fetched normally. Grouped admin reads are authorized by the same session checks as their individual endpoints.

Job Queue supports Material (A–Z) within each stage and bulk Mark selected in process. Upload a part photo before saving a new or edited job. Existing photos can be kept when editing.

Apply `supabase/compact-state.sql` before deploying v1.17.8. Validated saves send a state patch to the service-only RPC, which checks the revision and changes state atomically. Preview and sizing reads use a separate attached-file lookup and do not count as downloads.

Feeds & Speeds uses the public workspace snapshot for cutting values and reuses photos already in that snapshot. When the snapshot expires, a lookup checks its revision before using it. The v1.17.11 API adds this catalogue without a database migration. The frontend can still call the single-setting route when connected to an older API.


Apply `supabase/lean-reads.sql` after `supabase/compact-state.sql` and `supabase/download-start.sql` before deploying v1.17.15. On a new installation, `schema.sql` includes all three. The private workspace read checks the revision and sends drawing metadata only. It retains the report fields used to recover old job dates and hide obsolete stock entries. The Download button reads one attached file and confirms that attachment in the transaction that records the request and optionally starts the job. Drawing bytes, full history, and backup compatibility stay in the existing database. General writes, admin panels and backups may still read the full state.

In **Feeds & Speeds → Manage cutting settings**, you can enter an optional **Tab thickness** in inches for each mill and material. It appears in lookup results and is included in backups. Leave it blank when no thickness is specified.

In **Settings**, click **Report history & undo** to collapse or expand the admin report list. Your browser remembers your choice.
