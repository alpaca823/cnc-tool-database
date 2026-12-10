# Claude Code instructions

Read and follow [AGENTS.md](AGENTS.md) before editing this repository.
Start and maintain an entry in [AI-WORK-LOG.md](AI-WORK-LOG.md) for every repository-changing task.
Use the same source, access/privacy, testing, versioning and release rules as other AI maintainers.
Keep Beta Testing off unless the user explicitly requests it.

Current Job Queue rules (v1.17.0): In queue/In process/Done; public optional-stock completion, atomic bulk completion and UTC timesheet CSV. Preserve completion timestamps and admin undo. Add cut is only in Job Queue and scrolls to its form. Keep mobile controls touch-friendly. Follow AGENTS.md for all details.

Mobile layout: Settings offers Comfortable (larger mobile touch targets) and Classic (the prior mobile spacing). Remember the choice per browser, independently of theme. Keep both layouts functional and preserve all job features in Classic.

Repeated drawing cuts on a single shaped remnant update its existing record and footprint. Hide exhausted cut-source entries proven by unchanged cut history from Materials/Inventory/alerts; retain their records in backups for undo. Never hide unrelated out-of-stock entries or delete shop history. Multiple identical sheets still split a newly cut remnant from uncut stock.

Successful job Download-button requests move queued jobs to In process, with logged admin undo. Previews/background reads and failures do not start jobs; Done jobs remain Done. Shared count/status changes must use the private atomic download-start RPC; repeated downloads count without changing inventory revision. Offline downloads start local jobs without analytics. Always show all three stage counters in Job Queue and Dashboard on both mobile layouts, including empty stages.
