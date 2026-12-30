# Contributing

Issues and pull requests are welcome.

- Keep `bin/claude-artifact-sync` one self-contained script for Python 3.9+ (macOS's `/usr/bin/python3`), standard library only.
- **Copies are made only by a session the user started and asked.** Claude Code turns artifact tools off in scripted runs on purpose. Pull requests that drive Claude Code in the background, or read or store a login, will not be merged.
- The hook must never fail, print or wait: it runs inside every session. Problems go to `last-error`, which `doctor` shows.
- An account that was not named in `setup` is never recorded.
- Nothing is ever overwritten that the user might want: a change in two accounts is a conflict, a copy that is shared is left alone, a deleted copy stays deleted.
- Saved content counts only when every file matches its checksum. When the full content cannot be known, store none and let the owner's session read it.
- The extension asks the command about one link and one account at a time, and learns nothing else. Add no permission without a need that the listing explains.
- Add a test for every behaviour change. Tests run in a throwaway `HOME` whose path contains a space, and must never touch the real `~/.claude`.

## Claude behaviour to re-check

These were last checked against Claude Code 2.1.358 on December 29, 2026. Re-check them when a release changes anything nearby.

- Artifact tools come from the `claude-artifacts` MCP server. `PostToolUse` gets `tool_response` as a list of text blocks. The first JSON one has `slug`, `version`, `url`, `read` and `own_file_count` after a publish.
- `read_file` saves files to disk and names them as `artifact://<slug>/<path>] … saved to <file>`.
- Versions start with a timestamp, so a higher number is newer.
- `publish_files` with no `mode` keeps files that are not named; `replace` removes them.
- Claude Code records the signed-in organization in `.claude.json` under `oauthAccount`.
- claude.ai keeps the signed-in organization in the cookie `lastActiveOrg`, readable by the page.

## Before opening a PR

```bash
ruff check . && ruff check bin/claude-artifact-sync && shellcheck install.sh docs/demo-env.sh
python3 -m unittest discover tests
node tests/extension.mjs
```
