# Chrome Web Store listing

What goes into the [developer dashboard](https://chrome.google.com/webstore/devconsole), in its order. Name and summary come from the manifest.

**Package:** `dist/chrome-web-store-<version>.zip`, made by `scripts/package-extension.py`.

## Store listing

Description:

```text
For people who use more than one Claude account.

A Claude artifact opens only in the account that owns it. In your other accounts, its link says "Page not found". If you keep a copy in each account with the free claude-artifact-sync command, this extension takes you to the copy that belongs to the account you are signed in to.

THIS EXTENSION NEEDS A COMMAND-LINE TOOL. On its own it does nothing. Install the tool first (macOS or Linux):
brew install SteveVitali/tap/claude-artifact-sync

It is off until you turn it on. Then it reads two things on claude.ai artifact pages: the page's address and the ID of the organization you are signed in to (from the cookie lastActiveOrg). Both go only to the tool on your own computer. Nothing is sent over the network.

Free and open source. Unofficial: not made, endorsed or sponsored by Anthropic. Claude is a trademark of Anthropic.
```

- **Category:** Workflow & Planning
- **Language:** English
- **Store icon:** `extension/icons/128.png`
- **Screenshots, in this order:** `docs/media/store-1-opens-your-copy.png`, `store-2-not-copied-yet.png`, `store-3-settings.png`
- **Small promo tile:** `docs/media/store-tile-440x280.png`
- **Homepage URL:** `https://github.com/SteveVitali/claude-artifact-sync`
- **Support URL:** `https://github.com/SteveVitali/claude-artifact-sync/issues`

## Privacy

Single purpose:

```text
Open the user's own copy of a Claude artifact when a link belongs to another of their accounts.
```

nativeMessaging:

```text
Asks the user's locally installed claude-artifact-sync command which link is the copy for the signed-in account. The extension has no server, so this is its only source of answers.
```

storage:

```text
Remembers one thing: whether the user turned the extension on.
```

Host permission, if asked (claude.ai artifact pages):

```text
Runs only on claude.ai artifact pages. Reads the page address and the signed-in organization's ID, and goes to the user's own copy of that artifact.
```

- **Remote code:** no
- **Data usage:** tick "Web history" (the address of artifact pages) and "Personally identifiable information" (an account's organization ID). Both are handled on the user's computer only.
- **Certifications:** read the three statements. [PRIVACY.md](PRIVACY.md) describes what the extension does.
- **Privacy policy URL:** `https://github.com/SteveVitali/claude-artifact-sync/blob/main/docs/PRIVACY.md`

## Distribution

Free, public, all regions.

## Test instructions

```text
This extension needs a companion command. No test account is needed for steps 1 to 3 (macOS or Linux).
1. Install the extension. Its settings page opens and says "Off" and "Not found".
2. Run: brew install SteveVitali/tap/claude-artifact-sync
3. Clone https://github.com/SteveVitali/claude-artifact-sync and run: node tests/extension.mjs
It runs this extension and the command in a headless Chrome against a stand-in for claude.ai.
With two Claude accounts signed in to Claude Code: run "claude-artifact-sync setup <account> <account>", publish an artifact in one, type /claude-artifact-sync in the other, then open the first link in Chrome.
```
