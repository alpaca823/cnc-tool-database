# CNC Database — offline edition

Open the extracted `CNC-Tool-Database.html` in Chrome, Edge or Firefox. No installation or server is required. Data stays in that browser/profile on that computer; clearing browser data can remove it.

The sidebar contains Dashboard, Feeds & Speeds, Mills, Inventory, Materials, Job Queue, Notes, Settings and What’s new. Dimensions use inches; feed and plunge rates use inches per minute. A mentor must be present for CNC cutting.

Visitors can browse, manage jobs and report cuts or broken mills. Admins maintain libraries/settings and undo logged changes. Ask your team mentor for access.

## Jobs and drawings

A part photo is required when saving a new or edited job. Existing jobs without photos can still change status. JPG/PNG/WebP uploads are resized, displayed in the queue and Dashboard, and included in backups/offline copies. Photos are separate from CAD attachments and do not determine cutting geometry.

Jobs include an editable revision number (starting at 1), shown in the Job Queue and Dashboard. It does not increase automatically. Jobs require material (a saved entry or Other), decimal thickness, Added / edited by and Approved by. Use clean part geometry at 1:1 scale, one view, without dimensions, labels or borders. Confirm drawing units and the calculated size. View example shows a sample drawing.

DWG/DXF/SVG can supply automatic dimensions. Other supported attachments can be stored without automatic sizing. Each job allows up to 3 files, totaling 5 MB. When completing a job, visitors select stock and that job’s drawing when one exists. No drawing/non-CAD attachments use a confirmed whole stock piece. Anyone may complete without selections.

## Backups and updates

Use Settings to export JSON or download a portable HTML copy. Passwords are excluded from backups. Imports replace existing data. Copies are independent and do not synchronize with the shared website.

Before installing an update, keep a backup. Open the new HTML in the same browser/profile to retain its stored data, or import the backup if moving computers. Keep older numbered ZIPs unchanged. Large offline drawing collections remain subject to browser storage limits.

For development, release commands, Codex/Claude Code instructions and team ownership handoff, see the source repository’s [main README](https://github.com/alpaca823/cnc-tool-database#readme). Release history is in the included [change log](CHANGELOG.md).

## Feedback

Use **Send feedback** in the sidebar to submit a message with an optional name. Only logged-in admins can read, refresh or delete messages under **Settings → Feedback inbox**. Feedback stays with the installation where it was submitted. Admin JSON backups include the inbox; portable HTML snapshots exclude it. Importing an older backup without feedback leaves the existing inbox intact.

Drawing download tracking is available only on the shared website. Offline downloads are not counted, and server totals are never included in offline copies or JSON backups.

Admins can set **Low-stock alert at** when adding/editing a sheet entry in Materials. The threshold applies to that size/batch’s piece count; low means a positive quantity at or below the threshold, while zero remains out of stock. Leave it blank for out-of-stock alerts only. Status appears in Materials, Inventory and Dashboard alerts. New cut remnants start without a threshold; source entries keep theirs.

Cutting settings include optional **Stepover (%)**: a percentage of the mill diameter, greater than 0 and up to 100%. Admins edit it for a mill/material pair in Feeds & Speeds. Blank entries show Not specified. Saved values are included in backups and offline copies.

Job Queue → Order supports **Date added: newest first** and **Date added: oldest first**. This changes only the list view, not the planned cutting order or Dashboard queue. Original dates survive edits, backups and undo. Older jobs use their creation report when available; otherwise they show Unknown and sort last. Move controls are available only in an unfiltered Planned cutting order view.

Admins can create, rename, reset or remove separate logins in **Settings → Admin accounts**. Usernames and passwords are case-insensitive. Existing shared-login passwords remain available under Admin passwords. Account credentials are excluded from data exports; shared and offline accounts are independent.

Construction lines are allowed in drawings. XLINE/RAY guides, Construction/Centerline layers, isolated straight guides and dangling branches are excluded from part sizing and cut footprints. Keep a clear part outline; use guide layers for construction shapes that could otherwise look like a part. Original attachments are preserved.

Job Queue stages are In queue, In process and Done. Anyone can start/requeue jobs or finish without recording stock. Select active jobs and choose Mark selected done for atomic completion without stock changes. Admins can undo logged changes. Export job timesheet downloads all jobs as CSV with UTC submitted/completed dates and elapsed hours, not machining time. Unknown older dates are blank. Reopening clears the completion date. Add cut is in Job Queue and scrolls to its form; there is no Dashboard Add cut button.

Mobile layout: Settings offers Comfortable (larger mobile touch targets) and Classic (the prior mobile spacing). Remember the choice per browser, independently of theme. Keep both layouts functional and preserve all job features in Classic.

Choose **Place rectangle** in Materials or Inventory. Enter width and height in inches, or use a drawing to fill them in. Equal sides make a square. For a job’s sizing drawing, the starting size is the job’s rounded whole-inch size. Other CAD files use their measured bounds. Verify both dimensions, drag the middle to move it, or drag a corner handle around the center to rotate. The 90° buttons, slider and angle field also rotate the rectangle. Recording removes the entire rectangle, including any holes or gaps in the drawing. Original attachments and older cutouts keep their shapes.

A cut on a single shaped remnant updates that record. Cutting one of several sheets creates a separate remnant and leaves the other sheets intact.

Queued jobs ask whether to start on download. Download and start logs the status change for admin undo. Download only keeps the job status. Previews/background reads and failures do not start jobs; Done jobs remain Done. Shared count/status changes must use the private atomic download-start RPC; repeated downloads count without changing inventory revision. Offline downloads start local jobs without analytics. Always show all three stage counters in Job Queue and Dashboard on both mobile layouts, including empty stages.

In **Feeds & Speeds → Manage cutting settings**, you can enter an optional **Tab thickness** in inches for each mill and material. It appears in lookup results and is included in backups. Leave it blank when no thickness is specified.

In **Settings**, click **Report history & undo** to collapse or expand the admin report list. Your browser remembers your choice.
