# Change log

Release tracking begins with v1.14.8. Earlier releases remain available in their immutable numbered archives. Every subsequent release must increment the version and add an accurate entry here.

## 1.17.18

- Add a native iPhone project for shared job status updates, inventory, cutting settings and notes. Installation requires Apple signing.

## 1.17.17

- Collapse Report history & undo in Settings and remember the choice in your browser.

## 1.17.16

- Add optional tab thickness in inches to Feeds & Speeds settings, results, and backups.

## 1.17.15

- Shared workspace reads check the revision and load drawing details without file contents.
- Drawing downloads retrieve only the selected attachment and still count successful requests and start jobs when requested.

## 1.17.14

- Add the blue milling-tool logo for browser tabs, desktop shortcuts and home-screen icons.

## 1.17.13

- Keep the Materials heading in view when a mouse user selects a material in a narrow desktop window. Narrow touch screens still scroll to the selected details when needed.

## 1.17.12

- Open Materials at the top when navigating from another page so the sticky header leaves its title visible.

## 1.17.11

- Feeds & Speeds results use the shared workspace snapshot. Current settings open without an extra lookup, and expired snapshots check the database revision before displaying a result.
- Reuse tool and material photos already loaded in the workspace, while preserving older per-setting photos.

## 1.17.10

- Drag any rectangle corner handle around its center to rotate on the stock canvas with a mouse or touch.

## 1.17.9

- Place one editable rectangle or square on stock. Enter dimensions or use drawing bounds, drag to position and rotate with a slider, 90° buttons or an exact angle. Existing cutouts keep their shapes.
- Job placement reuses the saved size for the matching drawing. Dragging updates only the moving rectangle. Changing drawing units reuses the measured dimensions.
- The website loads DWG tools, the drawing example and the offline export template on demand. Offline HTML stays self-contained.

## 1.17.8

- Shared saves send a revision-checked patch with only changed sections and array rows. Postgres applies the patch atomically.
- Drawing previews, sizing and placement reads fetch one attached drawing directly. Download tracking keeps its existing path.

## 1.17.7

- Added Material (A–Z) within Job Queue stages, without changing planned cutting order.
- Require a part photo when saving a new or edited job. Existing photo-less jobs remain usable until edited.
- Added Mark selected in process with atomic version checks and admin undo.

## 1.17.6

- Keep forms that are fully visible stationary and focus their first field immediately. Keep smooth scrolling for forms farther down the page.

## 1.17.5

- Ask before starting a queued job from its drawing. Download only keeps the status and still records the private count.
- Smooth-scroll to forms and opened details with reduced-motion support. Stack download choices and improve touch targets on phones.
- Skip workspace reloads on download-only actions, decode drawing bytes more efficiently, load thumbnails lazily and cache browser API preflights.

## 1.17.4

- Reduced navigation and search redraws to the active page. Shared workspace refreshes check a database revision before reloading unchanged data and no longer hold up later saves. Admin panel reads are batched and keep their existing access checks.

## 1.17.3

- Start, return to queue and reopen use a targeted database transaction and refresh just the job status in the workspace. Admin undo and stale-edit checks are preserved.

## 1.17.2

- Moved the status controls directly below the Job Queue title and open the queue at the top.

## 1.17.1

- Successful Download-button requests start queued jobs, with logged admin undo. Shared status/count updates are atomic; previews, failed requests and background reads do not start jobs. Done jobs stay done; offline downloads start local jobs without collecting analytics.
- Added always-visible stage counters/filter buttons in Job Queue and Dashboard, including both mobile layouts and empty stages.
- Shared requests reuse one validated state snapshot, invalidated on changes and never shared between requests. Saves return only the matched row ID rather than the entire database. Download transitions send only the changed job/report to a private transaction.

## 1.17.0

- Added public In process/return-to-queue actions, stage counts and group headings, version-safe atomic bulk completion with admin undo, and public completion without stock changes. Existing material recording remains available.
- Added completion timestamps and CSV job timesheets with UTC submission/completion times and elapsed hours (not machining time). Unknown historical dates remain blank; reopening clears completion time and recompletion records a new time.
- Added a per-browser Comfortable/Classic mobile layout switch in Settings. Improved mobile touch targets, form input sizing, wrapped drawing controls and Job Queue action spacing.
- Repeated cuts on one shaped remnant update it in place. Obsolete exhausted cut-source rows are hidden from stock lists/alerts while retained for conflict-safe undo and backups.
- Add cut scrolls to the Job Queue form. Removed the Dashboard Add cut button. Updated shared AI-maintainer instructions and documentation.

## 1.16.15

- Drawing uploads accept construction guides: DXF/DWG XLINE/RAY entities, Construction/Centerline layers, isolated straight guides and dangling branches are ignored when deriving the part outline. Original attachments stay intact; actual outlines still require valid geometry.
- Updated drawing guidance in both supported editions. Beta Testing remains off.

## 1.16.14

- Added separate admin usernames/passwords with private account creation, editing, password reset and removal in Settings. Both login fields are case-insensitive; usernames are unique regardless of case.
- Preserved the permanent default login and existing additional-password logins. Editing or deleting an account revokes its sessions. Credentials remain excluded from exports and public data.

## 1.16.13

- Added newest-first and oldest-first date-added sorting and date labels to the Job Queue. Sorting does not change planned cutting order; move controls are disabled outside the planned view.
- New jobs receive an immutable creation timestamp. Older job dates are recovered from original creation reports when available; missing dates remain unknown and sort last. Dates survive edits, backups and undo.

## 1.16.12

- Changed stepover editing, saved cards and public results to percentage-only values greater than 0 and up to 100% of mill diameter. There is no inch-based input option.
- Existing distance values are converted for display only when a known mill diameter yields a valid percentage. Otherwise the percentage stays unspecified and the original distance is preserved in backups until replaced. Percentages are not affected by legacy metric conversion.

## 1.16.11

- Rewrote AGENTS.md as direct maintenance rules, added AI-WORK-LOG.md for task/check/deployment records, and added a CLAUDE.md bridge to the same instructions.

- Added optional stepover distance in inches to mill/material cutting settings, editing, saved-setting cards and public Feeds & Speeds results.
- Stepover accepts positive decimal distances, survives backups/offline copies and older-client edits, and converts legacy metric backup values to inches. Older settings remain unspecified until entered.

## 1.16.10

- Added an admin-editable low-stock threshold per material sheet/size entry. Positive quantities at or below the threshold show Low stock; zero remains Out of stock. Blank thresholds keep out-of-stock alerts only.
- Material alerts now appear on the Dashboard and matching status is shown in Materials/Inventory. Thresholds survive backups and source-piece cuts; new remnants start without an inherited threshold.

## 1.16.9

- Added admin-only Job Queue drawing download activity grouped by job, with a count and last successful request time for each drawing. Zero/Never is shown when no tracked request exists.
- Download buttons use a dedicated server endpoint and atomic per-job/drawing counters. Preview/background reads, offline downloads and failed requests are excluded. Counts represent served requests, not confirmed file saves, and start with this release without backfilling.
- Counters are stored separately from inventory with service-role-only table/function permissions. They contain no names, IPs or visitor identifiers, are excluded from public data/backups/offline copies, and survive inventory restores. Beta Testing remains off.

## 1.16.8

- Added a dedicated optional part photo upload, preview and removal control to Add/Edit job. JPG/PNG/WebP files are resized using the existing photo pipeline and shown in the Job Queue and Dashboard.
- Photos are saved in job records, JSON backups, offline copies and undo history. They are separate from CAD attachments and do not affect automatic sizing or completion drawing selection. Legacy jobs remain compatible.

## 1.16.7

- Removed the empty Beta Testing tab and its route for all users, including admins. Public drawing placement remains available through Materials, Inventory and job completion.
- Updated maintenance instructions to restore beta navigation only when explicitly requested by the user. Shaped-remnant error guidance now points to drawing placement.

## 1.16.6

- Added a public Send feedback form and a protected Settings feedback inbox with refresh and deletion for admins. Messages include submission time and an optional name, with bounded input and storage.
- Feedback is excluded from public workspace responses and portable HTML snapshots. Admin JSON backups include it; older backups that lack feedback preserve the existing inbox on import. Local and shared inboxes remain independent.

## 1.16.5

- Added an editable whole-number job revision, starting at 1, to Add/Edit job. The Job Queue and Dashboard display it; search, backups, edits and report undo retain it. Older jobs default to revision 1. Revisions change only when edited explicitly.

## 1.16.4

- Replaced terminal/clone instructions in the main README with separate Codex app and Claude app Code cloud-session steps, plus a shared request, review and publish workflow. No manual repository download or file upload is required for these workflows.

## 1.16.3

- Replaced accumulated README update history with concise usage, maintenance, Codex/Claude Code and team ownership handoff instructions. Documented continued collaborator access and the separate GitHub, Supabase and app permissions; no ownership or account settings were changed.
- Included active deployment workflows and root connection/build support files in future source release archives so incoming maintainers receive a complete deployment setup.

## 1.16.2

- Added consistent desktop/mobile spacing above the Job Queue editor and its drawing requirements card.
- Simplified drawing requirements to mention DWG/DXF and removed the whole-inch rounding sentence from that guidance. Existing drawing support and sizing behavior are preserved.

## 1.16.1

- Job forms require a saved material or Other, positive decimal thickness, Added / edited by, and Approved by. Length and width are calculated from a selected DWG/DXF/SVG outline, converted to inches and rounded upward to whole inches. Legacy jobs/backups remain readable and metadata survives older-client edits.
- Added drawing requirements and an offline example image: clean part geometry, one view, 1:1 scale, and no dimensions, labels or border. Users explicitly select drawing units and confirm scale. Unsupported CAD geometry blocks a form save; non-CAD attachments remain supported without automatic sizing.
- Completion lists only the job’s drawings. Jobs without drawings skip drawing selection; visitors still select stock. CAD placement records the remaining shape; no CAD uses a confirmed whole stock piece. Only authenticated admins may complete without selections. Both completion routes retain atomic reports and conflict-safe admin undo.
- Synchronized the generated root website entrypoints with the canonical build used by tests and packaging. Updated supported-edition documentation and outdated navigation/version regression checks.

## 1.15.5

- Added artifact-read permission and an artifact-visibility check before GitHub Pages deployment to address failed artifact discovery during the 5 MB upload-limit release.

## 1.15.4

- Raised Job Queue drawing attachments to 5 MB combined per job and 5 MB per file, retaining the three-file limit. Updated validation, backup checks and placement upload guidance. Existing total-library and browser storage limits still apply.

## 1.15.3

- Renamed the displayed app title, header and footer to CNC Database. Existing data and download filenames are preserved.

## 1.15.2

- Mark done in Job Queue and on the Dashboard now opens a drawing/stock selection dialog before placement. Canceling or leaving placement keeps the job pending.
- Recording the placed cut saves the material change and job completion in one transaction. Both reports identify the chosen drawing/stock and retain existing admin-only, conflict-safe undo and backup support.
- The dialog requires an available DWG/DXF/SVG drawing and an in-stock piece, with guidance when either is missing. Existing standalone material-cut recording remains available.

## 1.15.1

- Promoted drawing placement to public Materials and Inventory actions. Visitors can reuse Job Queue drawings or upload DWG/DXF/SVG, drag/rotate/scale grouped outlines, and record a cut against one stock piece.
- Added a public logged shape-cut action using the existing material-report history, atomic stock updates and conflict-safe admin-only undo. Stock administration remains protected; backups/offline snapshots retain shaped remnants.
- Released local DWG decoding, lines/arcs/circles/2D polylines, automatic endpoint joining/closure, annotation omission, outer-footprint tracking with internal-reference previews, and footprint DXF downloads. Limits remain 5,000 vertices per outline and 20,000 per footprint.
- Moved Job Queue to the first section of the Dashboard, above summary cards and inventory alerts.
- Removed published sign-in credentials from the current README files without changing login behavior.
- Left the admin-only Beta Testing tab empty for future work. Curves are approximated for stock tracking; toolpaths, kerf compensation, splines and automatic scrap separation remain unsupported.

## 1.14.29

- Removed new-mill creation from Feeds & Speeds. Cutting settings now use only registered mills; new mills are added in the Mills tab.
- Enforced the existing-mill requirement in both supported backends, rejecting unknown mills without changing settings or inventory. Existing backups and mill/settings data remain supported.

## 1.14.28

- Removed the tool/operation/machine/setup reminder below Feeds & Speeds results while keeping the mentor-required notice.
- Replaced the admin mill-number suggestion field with a standard dropdown of library mills. A separate New mill control preserves adding new mill numbers while saving settings; editing, clearing and refreshing preserve the appropriate input mode.

## 1.14.27

- Renamed Cut List to Job Queue in navigation, page and Dashboard headings, history labels, drawing reuse, and backup/import messages. Existing jobs, quantities, priorities and order are preserved.

## 1.14.26

- Added a consistent gap between Tool inventory and Material stock on the Inventory page, including mobile layouts.

## 1.14.25

- Added public read-only shape thumbnails in Materials, with an enlarged preview of sheet/remnant cutouts, inch dimensions, quantity, and remaining area.
- Previews update with saved stock changes and undo, and work in both supported editions and downloaded offline copies. Stock editing remains protected.

## 1.14.24

- Moved What’s new from inside Settings to its own sidebar tab directly below Settings.

## 1.14.23

- Added DWG files to drawing uploads, validation, and downloads in the Cut List and Dashboard.
- Kept DWG download-only for CAD software; existing attachment limits, backups, and admin undo remain supported.

## 1.14.22

- Added consistent spacing between public Settings cards and nested admin backup/password cards on desktop and mobile.
- Preserved Dashboard as the home page and the What’s new subpage/back navigation.
- Included the pending test-only v1.14.21 follow-up in this release; it was not published separately.

## 1.14.21

- Updated the shared setup regression test to check the visible global setup notice instead of the now-hidden Feeds & Speeds panel.
- Dashboard remains the default home page introduced in v1.14.20.

## 1.14.20

- Made Dashboard the initial page on opening and reloading both supported editions.
- Updated initial markup and navigation so Dashboard is shown immediately, before data finishes loading.
- Kept the mentor notice on Feeds & Speeds.

## 1.14.19

- Separated Dashboard summary cards, inventory alerts/quick access, and the Cut List with consistent vertical gaps.
- Removed the duplicate Dashboard stats margin so the new spacing stays consistent across desktop and mobile layouts.

## 1.14.18

- Added optional drawing attachments to cuts: PDF, SVG, DXF, PNG, JPG, and WebP, with upload/removal controls.
- Added image previews and file downloads in the Cut List and existing Dashboard cut queue.
- Added file-type/size validation, metadata-only workspace loading, and on-demand file retrieval.
- Stored each drawing once; undo snapshots reference file IDs, and backups/offline copies retain drawings and attachment undo history.

## 1.14.17

- Added a public What’s new page under Settings in both supported editions.
- Added brief release highlights, with recent versions first and earlier updates collapsed.
- Added build checks requiring current-version highlights and short, factual bullets tied to the change log.

## 1.14.16

- Opened Cut List creation, editing, priorities, reordering, reopening, deletion, and completion to visitors.
- Logged public plan changes with admin-only undo, version checks, dependency checks, and backup/offline history support.
- Added upcoming Cut List items to the Dashboard in planned order, with priorities, quantities, Add cut, Open Cut List, and Mark done controls.
- Kept mill, material, note, and settings administration protected.

## 1.14.15

- Added a built-in website visit counter, with today and total counts visible to everyone in Settings.
- Counts page openings site-wide using anonymous tab sessions, with a 30-minute repeat-count cooldown and Eastern Time daily totals.
- Kept counter requests independent of inventory loading, with isolated failure/retry handling.
- Stored aggregate daily counts and anonymous hashes (expired hashes are pruned on a subsequent visit after one day) in separate protected tables; no ad scripts, names, account details, or IP addresses are collected by this counter.
- Kept local HTML/preview use uncounted and excluded website statistics from inventory backups and restores.

## 1.14.14

- Added Material stock to Inventory, showing full sheets and leftovers with material, dimensions in inches, thickness, quantity, and availability.
- Expanded inventory search and summary totals to include material stock while keeping mill counts clearly labeled.
- Added public Record cut and View material actions plus admin Add material stock and Edit stock actions, using the existing material records.
- Preserved existing stock, reporting/undo permissions, and the prior removal of Location from Inventory.

## 1.14.13

- Allowed visitors to record material cuts, complete Cut List items, and report one broken mill without signing in.
- Logged reports with timestamps and optional reporter/details, and added admin-only Settings → Report history & undo.
- Added atomic undo for quantities, created leftovers, and completed cuts; newer edits block unsafe undo, and repeated undo cannot apply twice.
- Preserved report history and undo links in JSON backups and offline snapshots, with legacy backups remaining supported.
- Kept planning, inventory editing, and all other administrative actions protected.

## 1.14.12

- Added Low, Normal, High, and Urgent cut priorities, editable in the form or directly on a cut.
- Added Move up/down controls and numbered positions for pending cuts; new cuts append to the existing plan.
- Added a Priority first view without changing the saved cutting order. Reorder controls are disabled while searching or sorting by priority.
- Preserved priorities and order in shared data, JSON backups, imports, and offline snapshots. Older cuts default to Normal priority and keep their existing order.
- Protected priority changes and adjacent moves against stale edits.

## 1.14.11

- Added pin/unpin controls for notes; pinned notes appear first for all viewers.
- Added the Cut List tab with job names, quantities, materials, optional dimensions in inches, notes, completion/reopen controls, search, and status filters.
- Added Record cut to material sheet entries: atomically removes one original piece and optionally creates one smaller leftover, retaining material, thickness, and location.
- Added validation and stale-edit protection for these operations; planning a cut does not automatically deduct inventory.
- Included pin state and cut-list entries in shared loading, JSON backups, imports, and offline snapshots. Older backups remain compatible.

## 1.14.10

- Added a Notes sidebar tab with titles, multiline text, and search.
- Admins can create, edit, and delete notes; visitors have read-only access.
- Included notes in shared workspace loading, local storage, JSON backups, imports, and offline snapshots. Older backups open with an empty notes list.
- Added validation and stale-edit protection for note updates and deletions.
- Fixed duplicate-password checks for case variants and corrected fallback-password messages; existing credentials remain valid.
- Updated outdated authentication and navigation tests for the current password and Notes tab.

## 1.14.9

- Made the entire mill row selectable, including its number, specifications, and thumbnail.
- Kept the details panel matched to a visible mill when filtering; no matches clear the selection.
- Preserved independent Edit and purchase-link actions.

## 1.14.8

- Removed the Location column, storage-location input, and location search from the tool Inventory page. Material sheet locations remain available on Materials.
- Preserved existing tool locations when saving inventory counts and in backups.
- Added version-checked release logging and included the change log in both supported editions and source downloads.
