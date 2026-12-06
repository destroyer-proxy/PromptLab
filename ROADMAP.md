# PromptLab Roadmap

| Phase                                | Status                         | Scope and current state                                                                                                                                                                                                                                      |
| ------------------------------------ | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 01 · Foundation                      | Implemented                    | Tauri desktop shell, original branding and icons, prompt type, theme picker, and repository documentation are in place. Windows 11 x64 development and production launches were verified. The NSIS installer was built and still needs an installation test. |
| 02 · Core prompt management          | Implemented                    | Create, view, edit, delete, and copy prompts. Versioned local storage restores the library on launch. Windows 11 x64 restart verification passed.                                                                                                            |
| 03 · Organization                    | Implemented                    | Categories, tags, favorites, Unicode-aware search, filters, and sorting. Schema 2 migration and native unsaved-draft close protection are in place.                                                                                                          |
| 04 · Data management                 | Implemented                    | Validated library and individual prompt exchange, non-destructive merge, raw backup before corruption reset, and best-effort draft recovery.                                                                                                                 |
| 05 · UI and accessibility refinement | Implemented                    | Add keyboard shortcuts and help, improve dialog behavior, and verify long content and minimum-size layout.                                                                                                                                                   |
| 06 · Quality assurance               | Verified locally               | Automated, Windows executable, browser, audit, and representative performance checks are recorded in HANDOFF.md. Windows installer behavior still needs isolated verification.                                                                               |
| 07 · Open-source release             | External verification required | Windows artifacts and release notes are prepared. Sandbox installation and removal passed. Standard launch on a clean Windows machine, cross-platform checks, hosted CI, and publication approval remain pending.                                            |

See [HANDOFF.md](HANDOFF.md) for the current implementation and outstanding release checks.

## v1.0 readiness checklist

- [x] Verify keyboard shortcuts, dialog focus, themes, and the minimum-size layout.
- [x] Review library integrity, native permissions, dependency advisories, and representative performance.
- [x] Rebuild and smoke-test the Windows executable and record hashes for the unsigned packages.
- [x] Prepare native-runner CI, repository guidance, and release notes.
- [x] Record external platform tests, isolated installer testing, licensing, and publication prerequisites separately.
