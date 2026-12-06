<h1 align="center">PromptLab</h1>

<p align="center">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-blue"></a>
  <img alt="Project version 1.0.0" src="https://img.shields.io/badge/version-1.0.0-7158cf">
  <img alt="Windows x64 build" src="https://img.shields.io/badge/build-Windows%20x64-2563eb">
  <img alt="Local-first storage" src="https://img.shields.io/badge/storage-local--first-238636">
</p>

<p align="center"><strong>Save, organize, and reuse your AI prompts.</strong></p>

<p align="center">
  A free, open-source desktop library that keeps your prompts on your device.
  Works offline with the required runtime installed. No account or telemetry.
</p>

<p align="center">
  <a href="#install-on-windows-x64">Install</a> ·
  <a href="#use-promptlab">Quick start</a> ·
  <a href="#privacy-and-backups">Privacy and backups</a> ·
  <a href="#build-from-source">Build from source</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

## Explore the workspace

| Save once                                                      | Find it fast                                                         | Keep a backup                                              |
| -------------------------------------------------------------- | -------------------------------------------------------------------- | ---------------------------------------------------------- |
| Write a prompt, give it a title, and copy it when you need it. | Search by text or narrow the library by category, tag, or favorites. | Export the whole library as JSON or share a single prompt. |

![Windows library with three example prompts, including a favorite, plus category navigation and search controls](docs/promptlab-workspace.png)

_The library view shows categories on the left and search, tag filters, and sorting above your prompts._

## Install on Windows x64

1. In this repository’s **Releases** tab, open `v1.0.0` when it is published and download `PromptLab_1.0.0_x64-setup.exe`.
2. Compare the SHA-256 with the value in the release notes. In PowerShell, run `Get-FileHash .\PromptLab_1.0.0_x64-setup.exe -Algorithm SHA256` from the download folder.
3. Run the installer and open **PromptLab** from Start. Setup installs for the current user. If Microsoft Edge WebView2 Runtime is missing, setup may need an internet connection to download it.

If PromptLab reports that the runtime is unavailable, install the **Evergreen Standalone Installer (x64)** from [Microsoft’s WebView2 download page](https://developer.microsoft.com/en-us/microsoft-edge/webview2/) and reopen PromptLab.

The `v1.0.0` Windows binaries are unsigned. SmartScreen or an organization’s application policy may block them. Build and verification details are recorded in the [release notes](RELEASE_NOTES.md).

### Code signing

Free code signing provided by [SignPath.io](https://signpath.io/), certificate by [SignPath Foundation](https://signpath.org/) (application submitted and pending approval for upcoming Windows releases; `v1.0.0` remains unsigned). See [CODE_SIGNING.md](CODE_SIGNING.md) for the full code signing policy and verification instructions.

| Platform        | Verification                                                                                                                                                |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Windows 11 x64  | The production executable ran on Windows 11. Sandbox installation and removal passed. Installed-app launch required specifying the Sandbox’s WebView2 path. |
| Windows 10 x64  | Runtime and installation checks pending.                                                                                                                    |
| macOS and Linux | Packaging configurations exist. Native builds and runtime checks are pending.                                                                               |

## Use PromptLab

- Select **New prompt**, enter a title and prompt content, and save. Add a description, category, and tags to make it easier to find later.
- Search the library or narrow it by category, tag, or favorites. Select a prompt to read it, or use **Copy** to put its text on the clipboard.
- Open **Settings → Data management** to export a backup or preview a JSON import. Use **Export prompt** in the prompt viewer to share a single prompt. Imports merge into the existing library and skip identical records. When distinct prompts share an ID, the incoming prompt gets a new ID.
- Choose **System**, **Light**, or **Dark** under **Settings → Appearance**. The **Keyboard shortcuts** panel in Settings lists the available keys. On Windows, use `Ctrl+N` to create a prompt, `Ctrl+K` to focus search, and `Ctrl+S` to save in the editor. `Esc` dismisses a dialog or prompts about unsaved edits.

### Inside the prompt editor

![Windows prompt editor showing the title, description, prompt text, category, and tags](docs/promptlab-editor.jpg)

_The editor keeps prompt text, organization, and character count in one place._

## Privacy and backups

The library, appearance preference, and draft recovery data are stored in WebView LocalStorage. Storage is local to the app’s origin and WebView profile. It is unencrypted, and clearing app data can erase it. The desktop and browser development profiles have separate libraries. JSON exports and raw recovery files contain unencrypted data. Review them before sharing and keep backups outside the WebView profile.

If PromptLab cannot read the library, it blocks writes. Use **Settings → Data management → Export raw backup** before attempting recovery. Keep that raw file for manual recovery. Resetting unreadable storage requires a successful fresh backup and confirmation. Draft recovery keeps one separate draft and is best effort.

## Build from source

PromptLab uses Tauri 2 and Rust with React, TypeScript, Vite, and Tailwind CSS. Install Git, Node.js 24 LTS, npm, and stable Rust with `rustfmt` and `clippy`. Windows development also requires the MSVC Rust toolchain, Visual Studio Build Tools with **Desktop development with C++** and a Windows SDK, and WebView2 Runtime. See the [Tauri prerequisites guide](https://v2.tauri.app/start/prerequisites/) for platform-specific setup.

On Linux, native file dialogs require a working XDG desktop portal backend for your desktop environment.

Run these from the repository root.

```sh
npm ci
npm run tauri dev
```

Use `npm run dev` for frontend-only development. Native import and export require the desktop app.

To build the Windows x64 application and NSIS installer with locked dependencies, run the following on Windows.

```sh
npm run tauri build -- --target x86_64-pc-windows-msvc --bundles nsis -- --locked
```

The executable is `src-tauri/target/x86_64-pc-windows-msvc/release/promptlab.exe`. The installer is in the `bundle/nsis/` subdirectory of the same release directory.

## Contribute

See [CONTRIBUTING.md](CONTRIBUTING.md) for checks, [SECURITY.md](SECURITY.md) for private vulnerability reporting, and [CHANGELOG.md](CHANGELOG.md) for version history.

## License

PromptLab is released under the [MIT License](LICENSE). See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for third-party licenses and attribution.
