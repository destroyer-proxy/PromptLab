# Code Signing Policy

Free code signing provided by [SignPath.io](https://signpath.io/), certificate by [SignPath Foundation](https://signpath.org/).

> **Current status:** Application has been submitted to the SignPath Foundation and is **not yet approved**. PromptLab `1.0.0` Windows binaries are unsigned. Trusted Windows code signing applies only to releases built and signed through the approved SignPath pipeline after approval is granted.

## Signed artifacts

When SignPath signing is enabled for a release, the following Windows x64 binaries built exclusively by GitHub Actions on GitHub-hosted runners are submitted for signing:

- `promptlab.exe` (Windows x64 desktop executable, signed first before packaging)
- `PromptLab_<version>_x64-setup.exe` (Windows x64 NSIS installer, packaged around the signed `promptlab.exe` with `--no-binary-patching` and then signed)

Third-party runtimes (such as Microsoft Edge WebView2 Runtime) are not signed by PromptLab.

## Team roles and governance

All team members are required to use Multi-Factor Authentication (MFA) on GitHub and SignPath accounts.

- **Committers:** Can Selçuk (`@destroyer-proxy`)
- **Reviewers:** Can Selçuk (`@destroyer-proxy`)
- **Approvers:** Can Selçuk (`@destroyer-proxy`)

Production release signing requests (`release-signing`) require explicit manual approval in SignPath before a signed artifact is finalized. Automated testing uses a separate untrusted `test-signing` policy.

## Privacy policy

PromptLab is a local-first, offline desktop application. It does not require an account, does not collect telemetry, and does not transmit user data to external servers. See [Privacy and backups](README.md#privacy-and-backups) for full storage details.

## Verifying signed releases

For signed Windows releases, you can verify both the Authenticode signature and the SHA-256 checksum in PowerShell:

```powershell
Get-AuthenticodeSignature .\PromptLab_<version>_x64-setup.exe | Format-List
Get-FileHash .\PromptLab_<version>_x64-setup.exe -Algorithm SHA256
```

For releases signed via the SignPath Foundation, the certificate subject identifies **SignPath Foundation**. If you suspect tampering or a signature mismatch, report it privately following [SECURITY.md](SECURITY.md).

## Maintainer setup (after SignPath Foundation approval)

1. Install the official **SignPath** GitHub App on `destroyer-proxy/PromptLab`.
2. In SignPath, configure the project (`promptlab`), artifact configuration (`windows-release`), and signing policies (`test-signing` and `release-signing`) bound to `.github/workflows/sign-windows.yml`.
3. Add the following GitHub Actions configuration under **Settings → Secrets and variables → Actions**:
   - Secret: `SIGNPATH_API_TOKEN`
   - Variable: `SIGNPATH_ORGANIZATION_ID`
   - Optional variables if slugs differ from defaults: `SIGNPATH_PROJECT_SLUG`, `SIGNPATH_ARTIFACT_CONFIGURATION_SLUG`
4. Run the **Sign Windows Release (SignPath)** workflow manually with `test-signing` first, then `release-signing` once verified.
