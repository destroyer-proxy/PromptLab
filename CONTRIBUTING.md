# Contributing

Use the prerequisites and development commands in [README.md](README.md) and follow the repository conventions in [AGENTS.md](AGENTS.md).

Keep changes focused, use synthetic prompt fixtures, and include relevant test results in your pull request. Exercise data operations in a disposable profile. Changes to storage formats, imports, or native permissions need explicit review and tests for data preservation.

Before submitting, run `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, and `npm run build`. For Rust, run `cargo fmt --manifest-path src-tauri/Cargo.toml -- --check` and `cargo clippy --locked --manifest-path src-tauri/Cargo.toml -- -D warnings`. Keep both dependency lockfiles. Leave local profiles, credentials, and binaries out of changes.
