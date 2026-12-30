# Chrome Web Store listing

What to paste into the developer dashboard. Package: `scripts/package-extension.py` → `dist/`.

**Name:** claude-artifact-sync
**Summary:** the manifest's `description`
**Category:** Workflow & Planning. **Language:** English. **Price:** free
**Privacy policy:** https://github.com/SteveVitali/claude-artifact-sync/blob/main/docs/PRIVACY.md

## Description

> For people who use more than one Claude account.
>
> A Claude artifact opens only in the account that owns it. In your other accounts, its link says "Page not found". If you keep a copy in each account with the free claude-artifact-sync command, this extension takes you to the copy that belongs to the account you are signed in to.
>
> THIS EXTENSION NEEDS A COMMAND-LINE TOOL. On its own it does nothing. Install the tool first (macOS or Linux):
> brew install SteveVitali/tap/claude-artifact-sync
>
> It is off until you turn it on. Then it reads two things on claude.ai artifact pages: the page's address and the ID of the organization you are signed in to (from the cookie lastActiveOrg). Both go only to the tool on your own computer. Nothing is sent over the network.
>
> Free and open source. Unofficial: not made, endorsed or sponsored by Anthropic. Claude is a trademark of Anthropic.

## Privacy tab

- **Single purpose:** Open the user's own copy of a Claude artifact when a link belongs to another of their accounts.
- **nativeMessaging:** Asks the user's locally installed claude-artifact-sync command which link is the copy for the signed-in account.
- **storage:** Remembers whether the user turned the extension on.
- **Host access (claude.ai artifact pages):** Reads the page address and the signed-in organization's ID, and goes to the user's own copy.
- **Remote code:** No.
- **Data:** "Web history" (the address of artifact pages) and "Personally identifiable information" (an account's organization ID). Handled locally only. All three certifications apply.

## Test instructions

> The extension needs a companion command, so a reviewer without two Claude accounts can check it like this (macOS or Linux):
> 1. Install the extension. Its settings page opens. It says "Off" and "Not found".
> 2. Run: brew install SteveVitali/tap/claude-artifact-sync
> 3. The automated test runs the same extension against a stand-in for claude.ai and needs no account: clone the repository and run `node tests/extension.mjs`.
> With two Claude accounts signed in to Claude Code, run `claude-artifact-sync setup <account> <account>`, publish an artifact in one, run /claude-artifact-sync in the other, then open the first link in Chrome.

## Images

`docs/store/`: screenshots at 1280 x 800, made by `node tests/extension.mjs docs/store`.
