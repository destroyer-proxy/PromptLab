# Changelog

## 1.0.1 (unreleased)

- Prepare a Windows release for code signing. Application behavior is unchanged.
- Add SignPath Foundation code signing policy (`CODE_SIGNING.md`) and GitHub Actions Windows signing workflow (`.github/workflows/sign-windows.yml`).

## 1.0.0

- Add in-app shortcut help and keyboard controls for creating prompts, focusing search, and saving.
- Improve dialog naming and scrolling, keep desktop navigation visible, and limit card previews while preserving full prompt content.
- Prepare Windows, macOS Intel, macOS Apple Silicon, and Linux CI jobs. Manual dispatch packages artifacts for review.

## 0.4.0

- Add library and individual prompt JSON export, validated preview and merge, and backup-gated corrupted-library reset.
- Add best-effort recovery for an unsaved prompt draft.

## 0.3.0

- Add categories, tags, favorites, Unicode-aware search, filters, and sorting.
- Preserve an edited draft when the native window requests closure.

## 0.2.0

- Add prompt creation, viewing, editing, deletion and copying with local persistence.

## 0.1.0

- Establish the Tauri desktop shell, appearance settings, branding, and Windows packaging.
