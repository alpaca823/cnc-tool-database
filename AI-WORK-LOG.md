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
