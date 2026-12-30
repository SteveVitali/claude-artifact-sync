# Privacy policy

For the claude-artifact-sync Chrome extension and command. Last changed: December 29, 2026.

**Nothing you do is sent to the developer or to anyone else.** There is no server, no analytics and no account.

## What the extension handles

Only after you press **Agree and turn on**, and only on artifact pages of claude.ai:

- **The page's address,** to know which artifact the link is for.
- **The ID of the organization you are signed in to,** from the claude.ai cookie `lastActiveOrg`, to know which of your accounts is open.

It passes both to the claude-artifact-sync command on your own computer, which answers with the link to open. The extension does not keep them. It stores one thing, in Chrome's local storage: whether you turned it on. It does not read what is on the page, other cookies, or your browsing on any other site.

## What the command keeps

The command saves, on your computer only, the files and links of artifacts that the accounts you chose publish through Claude Code. They are in `~/.local/state/claude-artifact-sync`, readable only by your user account. The command never connects to the network. Copies in your other accounts are made by Claude Code, when you ask for them.

## Limited use

The use of information received from Chrome APIs adheres to the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/policies), including the Limited Use requirements. Data is used only to open your own copy of an artifact. It is not sold, not transferred to third parties, not used for advertising or credit decisions, and not read by any person.

## Stopping

Press **Turn off** in the extension or remove it. Run `claude-artifact-sync uninstall`, and delete the folder above to remove what was saved.

Questions: [open an issue](https://github.com/SteveVitali/claude-artifact-sync/issues).
