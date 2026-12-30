# VHS tape (https://github.com/charmbracelet/vhs) for the README demo.
# Render from the repo root:  vhs docs/demo.tape
# Runs in the sandbox built by docs/demo-env.sh; no real account or artifact is involved.

Output docs/demo.gif

Set Shell bash
Set FontSize 16
Set Width 1240
Set Height 520
Set Padding 16
Set Theme "Catppuccin Mocha"
Set TypingSpeed 35ms

Hide
Type "source docs/demo-env.sh && clear"
Enter
Sleep 1.5s
Show

Type "claude-artifact-sync setup --no-chrome default acme"
Enter
Sleep 3.5s

Hide
Type "demo_artifacts; clear"
Enter
Sleep 2.5s
Show

Type "# ...publish a few artifacts in both accounts..."
Enter
Sleep 1.2s
Type "claude-artifact-sync status"
Enter
Sleep 3s
Type "claude-artifact-sync pending"
Enter
Sleep 3s
Type "claude-artifact-sync link https://claude.ai/artifact/8Hk2mPq4RsTuVwXy acme"
Enter
Sleep 4s
