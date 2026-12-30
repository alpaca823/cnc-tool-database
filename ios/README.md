# CNC Database for iPhone

The SwiftUI app uses the website’s shared Supabase API. Internet access is required. Jobs, inventory, cutting settings and notes refresh on launch, when returning to the app and on pull to refresh. Refresh before cutting. A mentor must be present.

- Search jobs and confirm a start, return to queue, completion or reopen. Changes affect everyone. Completion leaves stock unchanged. Use the website to record a stock cut.
- Look up a mill and material in Feeds & Speeds. Check remaining sheets and low inventory. Read shop notes.
- Open the website from Notes to add or edit jobs, manage drawings, report cuts and use admin tools. Only the website supports those operations in this release.

## Install on an iPhone

1. On a Mac with Xcode 16 or later, open CNC.xcodeproj. Connect your iPhone running iOS 17 or later.
2. Add your Apple account in Xcode Settings → Accounts. In the CNC target’s Signing & Capabilities, select your team and choose a unique bundle identifier if needed.
3. Choose the iPhone as the destination and press Run. Follow the phone’s prompts to trust the Mac and enable Developer Mode if requested.

A free Personal Team build typically expires after seven days. For team testing through TestFlight, use an enrolled Apple Developer team, register the bundle identifier and app in App Store Connect, then use Product → Archive → Distribute App. Invite testers after Apple processes the build and any required review.

## Maintenance

The iPhone GitHub workflow compiles the Swift contract tests with synthetic data and builds for Simulator. A simulator build cannot run on a physical phone. The app uses the public connection in CNC/Connection.swift. Keep it aligned with the website config. Do not add service keys. Job writes go through the same server checks and history as the website. Pulling an unchanged revision avoids reloading the catalog. There is no background polling.

Manually running Check iPhone app in GitHub Actions also tests two public snapshot reads. It does not submit a job change or log shop data.
