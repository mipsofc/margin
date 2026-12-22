# Building Margin

Use Windows x64, WebView2, Node 24 or newer, npm, stable Rust and Visual Studio C++ Build Tools with Windows SDK. For Rust GNU, put MinGW-w64 bin on PATH, including dlltool and gcc.

Run `npm ci`, then `npm run tauri -- dev`. Run `npm run build` and `node smoke.mjs` with Chrome installed to exercise the production UI in an isolated profile. The browser harness uses temporary local storage. The Windows app uses SQLite in %APPDATA%\app.margin.notes. Settings live in the local WebView profile.

Use `npm run tauri -- build` to create the x64 installer under src-tauri/target/release/bundle/nsis. Keep the executable closed during packaging. Verify the desktop build by creating text and ink, closing the app, reopening and deleting the test note.

The Svelte shell is in src/App.svelte. Ink and Preferences own drawing and settings. src/ui holds shared controls. src/storage.js serializes writes to the commands in src-tauri/src/main.rs.

## Signed Windows updates

Settings > About checks the latest public GitHub release for `latest.json`. Install the first updater-enabled version manually. Each subsequent release needs a higher version, its original NSIS filename, the matching .sig and latest.json in the same release. A missing feed produces an error until the first release is published.

Keep encrypted backups of the Windows signing certificate with its private key and the updater key pair in `$HOME\.tauri\margin`. Only the public updater key belongs in the app configuration. Losing the private key prevents installed copies from accepting future releases. A self-signed Windows publisher can still trigger trust warnings.

From the project root, use the Margin certificate thumbprint from `Get-ChildItem Cert:\CurrentUser\My -CodeSigningCert`. With the build tools on PATH, run the following in PowerShell, choosing a new version for each release.

```powershell
./scripts/release.ps1 -Version 0.1.1 -Thumbprint <thumbprint>
```

The script signs the Windows binaries, generates a version-bound Tauri signature and verifies it with the embedded public key before publication. Output goes to `src-tauri/target/release/bundle/nsis`. The ordinary Tauri build remains unsigned.

### GitHub Actions

Before pushing to the default branch, configure the repository secrets. For the locally generated passwordless updater key, the following one-time command uses an authenticated GitHub CLI to replace WINDOWS_PFX_BASE64, WINDOWS_PFX_PASSWORD and TAURI_SIGNING_PRIVATE_KEY on mipsofc/margin. It exports the PFX in memory and passes secrets over stdin. Leave TAURI_SIGNING_PRIVATE_KEY_PASSWORD unset unless using a password-protected key.

```powershell
./scripts/configure-release-secrets.ps1 -Thumbprint <thumbprint>
```

A push to the default branch builds and publishes a stable release using the workflow run number and attempt for the patch version. Check that the release is public and that an older installed version offers the update under Settings > About.
