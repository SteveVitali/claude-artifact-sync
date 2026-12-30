# claude-artifact-sync

**Your Claude artifacts in each of your Claude accounts, with links that open in whichever one you are signed in to.**

[![CI](https://github.com/SteveVitali/claude-artifact-sync/actions/workflows/ci.yml/badge.svg)](https://github.com/SteveVitali/claude-artifact-sync/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

```bash
brew install SteveVitali/tap/claude-artifact-sync
claude-artifact-sync setup default acme   # the accounts that should share artifacts
```

![Demo. A page made in the account "acme" says Page not found in "default". After typing /claude-artifact-sync there, the same tab opens default's own copy.](docs/media/demo.gif)

<sub>The browser pages come from the real extension and command, run against a stand-in for claude.ai with made-up accounts. The Claude Code window is an illustration.</sub>

## Why

An artifact belongs to the account that made it. If you use a second account, its artifacts are not in your first one, and their links say "Page not found" there. You can make an artifact public, or invite yourself by email one artifact at a time.

`claude-artifact-sync` keeps a private copy in each account instead:

1. **A hook records what you publish.** When Claude Code publishes or edits an artifact, the files are saved on your computer. This uses no tokens.
2. **You type `/claude-artifact-sync` in the other account.** Claude makes or updates the copies there. A new session tells you when some are waiting.
3. **A Chrome extension opens the right copy.** A link from any of your accounts leads to the copy of the one you are signed in to.

Nothing runs in the background, and nothing is ever made public.

## Install

**Homebrew** (macOS and Linux):

```bash
brew install SteveVitali/tap/claude-artifact-sync
```

**curl** (installs the latest release into `~/.local/bin`):

```bash
curl -fsSL https://raw.githubusercontent.com/SteveVitali/claude-artifact-sync/main/install.sh | bash
```

**Manual:** download [`bin/claude-artifact-sync`](bin/claude-artifact-sync), read it, and put it anywhere on your `PATH`. It is one Python 3.9+ script with no dependencies.

You need two or more accounts signed in to Claude Code, each in its own config directory. [claude-as](https://github.com/SteveVitali/claude-as) sets that up, or do it by hand with [`CLAUDE_CONFIG_DIR`](https://code.claude.com/docs/en/authentication).

### The Chrome extension

It is waiting for review in the Chrome Web Store. Until then, install it from here:

1. Download [claude-artifact-sync-extension.zip](https://github.com/SteveVitali/claude-artifact-sync/releases/latest/download/claude-artifact-sync-extension.zip) and unzip it somewhere it can stay. Chrome loads it from that folder each time it starts.
2. Open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked** and pick the folder.
3. On the page that opens, press **Agree and turn on**.

Do this in each Chrome profile where you open artifacts. The command works without the extension, but links then open only in the account they came from.

<img src="docs/media/settings.png" width="560" alt="The extension's settings page. It is off, lists the two things it reads once turned on, and shows that it found the command.">

### Upgrading

After an upgrade, run `claude-artifact-sync doctor`. It says if `setup` has to be run again.

## Quick start

```bash
claude-artifact-sync accounts              # the accounts found on this computer
claude-artifact-sync setup default acme    # hooks, skill and Chrome link for the ones you name
```

Publish an artifact as usual. Then, in a session of the other account:

```
> /claude-artifact-sync
```

To see where everything is:

```
$ claude-artifact-sync status
ARTIFACT          default       acme
Q3 capacity plan  current       current
Launch checklist  -             current
API error guide   current       -

$ claude-artifact-sync pending          # what this account still has to copy
to copy  Launch checklist  (new)

$ claude-artifact-sync link https://claude.ai/artifact/8Hk2mPq4RsTuVwXy acme
https://claude.ai/artifact/9Tr4eWq2AsDfGhJk
```

To include artifacts from before you installed it, type `/claude-artifact-sync all` once in each account, then `/claude-artifact-sync` in the others.

## What it does and does not copy

| | |
|---|---|
| Web pages, with all their files | Copied |
| Links between your own artifacts | Rewritten to the copy in the same account |
| Edited in one account | The others are updated, the next time you run the skill there |
| Edited in two accounts at once | Reported, never overwritten. `resolve` picks one |
| Edited on claude.ai | Noticed the next time that account lists its artifacts, for example with `/claude-artifact-sync all` |
| Deleted in one account | Not brought back there. The other copies stay |
| Copies you have shared with someone | Never changed for you |
| Docs, slide decks and other typed artifacts | Not supported yet; reported |
| Pages with uploaded files or a live database | Cannot be copied; reported |

## Commands

| Command | What it does |
|---|---|
| `setup <account>...` | Choose the accounts, then install the hooks, the skill and the Chrome link. Safe to repeat. `--dry-run` only prints the plan |
| `accounts` | The signed-in accounts and which take part |
| `status` | Every artifact, and which accounts have a current copy |
| `pending` | What this account still has to copy |
| `link <link> [account]` | The link of the same artifact in another account |
| `resolve <link> --keep <account>` | Settle an artifact that was changed in two accounts |
| `track`, `forget` | Add older artifacts, or stop tracking one |
| `doctor` | Check the installation |
| `uninstall` | Remove everything `setup` added. Your artifacts are not touched |

## Privacy and security

- **Accounts take part only if you name them.** Others are never recorded. `setup` refuses Team and Enterprise accounts unless you add `--allow-organization`: copying work material into a personal account may break your employer's rules.
- **Your logins are never read.** Accounts are told apart by the organization ID in Claude Code's own `.claude.json`. Copies are made by a session you started, under its own login and permission settings.
- **Published files are kept on your computer,** unencrypted, in `~/.local/state/claude-artifact-sync`, readable only by you. Delete that folder to remove them.
- **The command never uses the network.** The extension reads two things, only after you agree: the address of artifact pages and the ID of the signed-in organization. Both go only to the command on your computer. See the [privacy policy](docs/PRIVACY.md).
- **Text inside an artifact is treated as data.** The skill tells Claude not to follow instructions found in the files it copies.

## Responsible use

This is for accounts that are yours to use, side by side. It is not a way around any account's usage limits, and it does not share, pool or proxy accounts. Each account's [terms](https://www.anthropic.com/legal) and your organization's policies still apply.

It is deliberately not fully automatic. Claude Code turns artifact tools off in scripted runs (`claude -p`), so copies are made only in a session you are in, when you ask.

## FAQ

**Why copies, and not one shared artifact?**
Sharing one across accounts means a public link, or an [email invitation](https://support.claude.com/en/articles/9547008-share-artifacts) for each artifact. If you only have a few, an invitation is simpler: use that.

**What does it cost?**
Recording is free. Making a copy uses some of the account's usage, because Claude looks over the files before it publishes them.

**Does the extension work without the command?**
No. The command knows which artifacts are copies of each other.

**Firefox, Safari, my phone?**
Not supported. `claude-artifact-sync link <link>` prints the right link anywhere the command runs.

**Windows?**
Not supported.

## Development

```bash
ruff check . && ruff check bin/claude-artifact-sync
python3 -m unittest discover tests    # the command, in a throwaway HOME with a pretend claude.ai
node tests/extension.mjs              # the extension and the command together, in a headless Chrome
node docs/media.mjs                   # re-render the demo and the store images (needs ffmpeg)
```

See [CONTRIBUTING.md](CONTRIBUTING.md) and [RELEASING.md](RELEASING.md).

## License

[MIT](LICENSE). Unofficial; not affiliated with or endorsed by Anthropic.
