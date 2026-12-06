# PromptLab 1.0.0 handoff

## Release status

The Windows x64 executable and unsigned NSIS installer were rebuilt with locked dependencies. The executable reopened a synthetic test library on Windows 11 without Vite. Hosted CI, Windows 10, macOS, and Linux still require verification. The release notes record the Windows Sandbox results.

| Artifact               | Local path                                                           |
| ---------------------- | -------------------------------------------------------------------- |
| Windows application    | `release-artifacts/v1.0.0/windows-x64/promptlab.exe`                 |
| Windows NSIS installer | `release-artifacts/v1.0.0/windows-x64/PromptLab_1.0.0_x64-setup.exe` |

The Git-ignored release folder also contains `SHA256SUMS.txt`, the MIT license, and Windows dependency notices. See the [release notes draft](RELEASE_NOTES.md) for the public artifact details.

## Architecture and data

- The application identifier remains `app.promptlab.desktop`. WebView LocalStorage keeps the library under the existing key and schema 2. Schema 1 is read and migrated in memory.
- [libraryTransfer.ts](src/features/prompts/libraryTransfer.ts) validates the portable file independently of the storage schema. Import previews are read-only. Merges skip identical records, copy conflicting prompts to fresh IDs, and relink incoming categories without replacing local data.
- [promptStorage.ts](src/features/prompts/promptStorage.ts) checks the last-read raw value before applying changes. Corruption reset requires a saved raw backup and a second check of the unreadable data.
- [draftRecovery.ts](src/features/prompts/draftRecovery.ts) keeps one separate best-effort draft. Saving a draft restored after its original changed or disappeared creates a new prompt. LocalStorage and backup files are unencrypted. Sudden shutdowns, quota limits, and clearing the WebView profile can lose data.
- [library_files.rs](src-tauri/src/library_files.rs) uses Tauri's Rust dialog plugin and `tempfile`. Writes are prepared in the selected directory and synchronized before persisting. The local main WebView can request only a confirmed close, a user-selected read, or a user-selected save. Imported content is displayed as text. There are no new application dependencies or permissions from 0.4.0 to 1.0.0.

## Validation

- All 20 Node tests passed for the release candidate, as did TypeScript, ESLint, Prettier, Vite, rustfmt, Clippy, and locked Windows NSIS packaging. The existing workflow previously passed `actionlint` and its pinned references were checked against upstream tags. A hosted run is pending.
- Earlier Windows 11 production WebView checks covered shortcuts, prompt and category operations, filters, themes, file transfer, clipboard, minimum window size, dirty-close protection, recovery, and restart persistence. The release preparation rechecked native import preview and merge with a synthetic library, editor dismissal, theme switching, and launch with persisted data.
- Browser checks used synthetic data for backup cancellation and failure, preview, duplicates, draft recovery, rendering long content, and the 560 × 440 viewport. In a single local Chromium run with 501 synthetic prompts, reload to first visible row took approximately 641 ms. Five search interactions took 36–200 ms including automation. The production JavaScript was 259.30 kB, or 80.60 kB gzip. These are local observations.
- The npm lockfile updates the transitive development dependency `minimatch` to 11.0.10. The Cargo lockfile replaces yanked `pin-project-lite` 0.2.18 with 0.2.19. The repeated npm audits found zero vulnerabilities. RustSec scanned 425 resolved crates and issued one unmaintained warning for `chrono` 0.4.45. It has no patched version and does not occur in the Windows dependency tree. [RUSTSEC-2026-0543](https://rustsec.org/advisories/RUSTSEC-2026-0543.html)

## Git and publication

The working tree contains the release candidate. The existing index holds the Phase 01 foundation. Preserve both. A separate validated Phase 04 tree was found, so after approval the proposed order is the foundation, the Phase 04 checkpoint, and the 1.0.0 release work. Confirm the intended file list for each commit before writing history.

The MIT copyright notice is complete. Review the intended first commit before staging the release candidate. Run the hosted workflow and confirm the release notes and the checksums of the exact files being published. Repository publication and release creation require maintainer approval.
