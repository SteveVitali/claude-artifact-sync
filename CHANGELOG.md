# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/).

## [0.1.2] - 2026-12-29

### Fixed
- The first edit of an artifact whose earlier files were never saved is now
  saved by the hook. Before, you had to run `/claude-artifact-sync` in the
  account that made the edit before the other accounts could copy it.

## [0.1.1] - 2026-12-29

### Added
- The command accepts the Chrome Web Store build of the extension. If you ran
  `setup` with 0.1.0, run it again before you switch to that build.

## [0.1.0] - 2026-12-29

### Added
- A Claude Code hook that saves what each of your accounts publishes.
- The `/claude-artifact-sync` skill, which makes and updates the copies in the account you run it in.
- A Chrome extension that opens the copy belonging to the signed-in account.
- `setup`, `accounts`, `status`, `pending`, `link`, `resolve`, `track`, `forget`, `doctor` and `uninstall`.

[0.1.2]: https://github.com/SteveVitali/claude-artifact-sync/releases/tag/v0.1.2
[0.1.1]: https://github.com/SteveVitali/claude-artifact-sync/releases/tag/v0.1.1
[0.1.0]: https://github.com/SteveVitali/claude-artifact-sync/releases/tag/v0.1.0
