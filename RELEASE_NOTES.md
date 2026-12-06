# PromptLab 1.0.0 release notes draft

PromptLab is a local, offline desktop library for creating, organizing, and reusing AI prompts. No account is required.

## What is included

- Create, edit, copy, and organize prompts with categories, tags, favorites, search, filters, and sorting.
- Transfer a library or a single prompt as UTF-8 JSON. Review an import preview before merging. Existing content is kept on conflicts.
- Back up unreadable storage before resetting it and recover a recently edited draft when available.
- Choose a light, dark, or system theme. Use Ctrl or Command with N to create a prompt, K to focus search, and S to save from the editor. Escape closes a dialog or prompts about an edited draft.

## Installation

On Windows x64, install PromptLab for the current user with the NSIS setup. The app requires Microsoft Edge WebView2 Runtime. Check the SHA-256 of your download before running it. The binaries are unsigned and may be blocked by Windows or by an organization’s application policy. See the [README](README.md) for installation and platform details.

The repository contains packaging configurations for macOS Intel and Apple Silicon and Linux x64. Those artifacts need successful native builds and smoke tests before they are distributed. Unsigned macOS artifacts may be blocked by Gatekeeper.

### Windows x64 release artifacts

| File                            |     Bytes | SHA-256                                                            |
| ------------------------------- | --------: | ------------------------------------------------------------------ |
| `PromptLab_1.0.0_x64-setup.exe` | 2,180,601 | `bda9cd6e25b34b8a5a233f63f44607a3ac7c0d7a124d1e3e0470c1d443b26d39` |
| `promptlab.exe`                 | 9,722,368 | `ac03b0178aef1febae902523d276f51410b533a8a1c58a9624bb97e9a6268f66` |

The Windows 11 x64 executable opened the saved test library without a development server. Both Windows files report version 1.0.0. The installer was built for the `x86_64-pc-windows-msvc` target with locked dependencies. Build-host paths were remapped before bundling.

Installation and removal completed in an offline Windows 11 Sandbox. The installed app opened when the Sandbox’s existing WebView2 folder was supplied to the test process. Default runtime discovery and the separate Evergreen setup failed in that Sandbox. A similar Windows Sandbox runtime issue is tracked by [Microsoft Edge WebView2 Feedback](https://github.com/MicrosoftEdge/WebView2Feedback/issues/5697). Upgrade from an earlier version, Windows 10, macOS, Linux, and hosted CI remain unverified.

## Data and limits

Back up the library before upgrading. Prompt libraries, exports, and recovery files are unencrypted. Draft recovery is best effort, and clearing the WebView profile can erase the library. Keep exports in a separate location.

Attach `SHA256SUMS.txt`, `LICENSE.txt`, and `PromptLab-Windows-Notices.txt` alongside the binaries. Publication requires maintainer approval. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
