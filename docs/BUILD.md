# Building ResolveKit

## Prerequisites

- **Rust** 1.77.2+ (`rustup install stable`)
- **Node.js** 18+ with **pnpm** (`npm i -g pnpm`)
- **Xcode Command Line Tools** (`xcode-select --install`)
- **Tauri CLI** (installed via pnpm devDependencies)

## Development

```bash
pnpm install
pnpm tauri dev
```

This starts Vite dev server + Rust backend with hot reload.

## Production Build

### 1. Build the app + DMG

```bash
TAURI_SIGNING_PRIVATE_KEY=$(cat ~/.tauri/resolvekit.key) \
TAURI_SIGNING_PRIVATE_KEY_PASSWORD="" \
pnpm tauri build
```

### 2. Output locations

| Artifact | Path |
|----------|------|
| `.app` bundle | `src-tauri/target/release/bundle/macos/resolvekit.app` |
| `.dmg` installer | `src-tauri/target/release/bundle/dmg/resolvekit_<version>_aarch64.dmg` |
| Updater `.tar.gz` | `src-tauri/target/release/bundle/macos/resolvekit.app.tar.gz` |
| Updater signature | `src-tauri/target/release/bundle/macos/resolvekit.app.tar.gz.sig` |

### 3. Install locally

Either:
- Double-click the `.dmg`, drag `resolvekit.app` to `/Applications`
- Or copy directly: `cp -r src-tauri/target/release/bundle/macos/resolvekit.app /Applications/`

## Updater Signing

The app uses Tauri's built-in updater with Ed25519 signing.

### Key locations

| Key | Location | Purpose |
|-----|----------|---------|
| Private key | `~/.tauri/resolvekit.key` | Signs builds. **Never commit this.** |
| Public key | `src-tauri/tauri.conf.json` → `plugins.updater.pubkey` | Ships with app, verifies updates. |

### Generating new keys (only if lost)

```bash
pnpm tauri signer generate -w ~/.tauri/resolvekit.key
```

Press Enter twice for no password. Copy the public key into `tauri.conf.json`.

### How auto-updates work

1. App checks `plugins.updater.endpoints` in `tauri.conf.json` for a `latest.json`
2. If a newer version exists, downloads the `.tar.gz` + `.sig`
3. Verifies signature against the embedded public key
4. Installs if valid

To publish an update: create a GitHub Release with the `.tar.gz`, `.sig`, and a `latest.json` pointing to them.

## Version Bumping

Update version in all three files:

```
src-tauri/tauri.conf.json  →  "version": "X.Y.Z"
src-tauri/Cargo.toml       →  version = "X.Y.Z"
package.json               →  "version": "X.Y.Z"
```

Then tag: `git tag -a vX.Y.Z -m "description"`

## Troubleshooting

**Build fails with signing error:**
Make sure `TAURI_SIGNING_PRIVATE_KEY` env var is set. The key file must exist at `~/.tauri/resolvekit.key`.

**`beforeBuildCommand failed`:**
TypeScript errors. Run `pnpm build` standalone to see them.

**App can't find `gh` or `claude` CLI:**
The app uses `fix-path-env` to resolve PATH in GUI context. Ensure `gh` and `claude` are installed via Homebrew or a standard location.
