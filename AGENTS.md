# CNC Tool Database maintenance

Support the local HTML and GitHub Pages/Supabase editions. The user discontinued Google Apps Script support in v1.14.1. Keep cnc-scripts and old numbered archives for reference, but do not rebuild or release Google editions. Preserve existing data and credentials. The default login is admin/Feds201, case-insensitive, replacing the old admin/admin fallback by explicit user request. Use canonical cnc-local sources and cnc-pages server generation. Run build-both.py and appropriate supported-edition tests. Keep versions synchronized and numbered release ZIPs immutable. Never expose server database keys. Keep the mentor notice. Shared and offline data remain independent; backups exclude passwords.

Every released change must increment the synchronized version and be recorded accurately in the root CHANGELOG.md. Include that log in both supported release packages. Never invent fixes.

Visitors may manage all Cut List actions (add, edit, priority, order, reopen, delete, complete), record material cuts, and report broken mills. These public actions must remain logged and reversible only by admins; mill, material, note, and settings administration stays protected. Undo must never overwrite later changes.

Each release must update cnc-local/whats-new.json with 1–3 short, factual bullets (at most 100 characters each) for the current version. Keep future ideas out of release highlights.

Drawing placement was promoted to public release v1.15.1. Visitors may place drawings and record shaped material cuts, with logging and admin-only conflict-safe undo. Material administration stays protected. The Beta Testing tab is removed. Do not recreate it or add features to a beta tab unless the user explicitly requests it. Future unreleased experiments belong in BETA-CHANGELOG.md and separate --beta packages, with no public version/highlight changes until released.

Read-only Materials stock previews remain public (since v1.14.25).

New mills are created through the Mills tab. Feeds & Speeds must select an existing registered mill; saving settings must not create a mill implicitly. Preserve legacy backup restoration.

Mark done lists only the job’s drawings. Visitors must select stock and a drawing when one is attached; no drawing skips only drawing selection. CAD placement records a shaped cut; other/no drawings explicitly consume a whole stock piece. Only authenticated admins may complete without selections. Combined recording must be atomic, logged and reversible by admins without overwriting later edits.

Job form saves require a registered material or Other, positive decimal thickness, added/edited by and approved by. CAD bounds determine length/width rounded upward to whole inches. Preserve legacy jobs/backups and optional metadata during old-client edits.

Feedback submissions are public; listing/deleting feedback requires admin authentication. Never include feedback in public workspace responses or portable HTML. Clear inbox DOM/cache on logout. Admin JSON backups include feedback; imports without that field preserve the installation’s inbox.

Drawing download totals are server-side and admin-only. Only the dedicated Download-button request may increment them after a valid job/drawing lookup. Keep previews/background reads and offline downloads untracked. Never put totals in workspace data, inventory backups, portable HTML or local storage, and clear private UI/cache on logout. Collect no names, IP addresses or visitor identifiers. Counters must increment atomically without acquiring or changing the inventory revision.
