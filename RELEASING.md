# Releasing claude-artifact-sync

## Versioning

Semver. `VERSION` in `bin/claude-artifact-sync` is the source of truth. `version` in `extension/manifest.json` changes only when the extension does.

## Checklist

1. Update `VERSION`, and the manifest's `version` if the extension changed.
2. Add a dated section to `CHANGELOG.md`, and its link at the bottom.
3. If Claude Code has had releases since the last check, go through "Claude behaviour to re-check" in `CONTRIBUTING.md`, then update the version there and in `cmd_doctor`.
4. Run everything under "Before opening a PR" in `CONTRIBUTING.md`, and `gitleaks git .`.
5. Commit, tag and push, then create the release with the script and the extension attached (the curl installer downloads the script):

   ```bash
   git tag -a vX.Y.Z -m "vX.Y.Z"
   git push origin main --tags
   scripts/package-extension.py
   awk -v v="X.Y.Z" '$0 ~ "^## \\[" v "\\]" {f=1; next} /^## \[/ {f=0} /^\[[0-9.]+\]: / {f=0} f' CHANGELOG.md > /tmp/notes.md
   gh release create vX.Y.Z bin/claude-artifact-sync dist/*.zip --title vX.Y.Z --notes-file /tmp/notes.md
   ```

6. Compute the tarball digest and update `Formula/claude-artifact-sync.rb` (`url` and `sha256`):

   ```bash
   curl -fsSL https://github.com/SteveVitali/claude-artifact-sync/archive/refs/tags/vX.Y.Z.tar.gz | shasum -a 256
   ```

7. Copy the formula into `SteveVitali/homebrew-tap` (`Formula/`), commit and push it, then check:

   ```bash
   brew update && brew upgrade claude-artifact-sync || brew install SteveVitali/tap/claude-artifact-sync
   brew test claude-artifact-sync && claude-artifact-sync --version
   ```

## Chrome Web Store

1. Upload `dist/claude-artifact-sync-extension-X.Y.Z.zip` in the [developer dashboard](https://chrome.google.com/webstore/devconsole) and fill in the listing from [docs/STORE.md](docs/STORE.md).
2. **First upload only:** the store gives the extension its own ID. Before publishing, copy the public key from the dashboard's Package tab into `key` in `extension/manifest.json`, so the unpacked build gets the same ID. Add the new ID to `EXTENSION_IDS` in the command, and release the command first: it refuses extensions it does not know.
