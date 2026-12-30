#!/bin/bash
# Sandbox for docs/demo.tape: a throwaway HOME with two made-up accounts and three made-up artifacts.
# Nothing of yours is read or changed. Source it from the repo root.
rm -rf /tmp/claude-artifact-sync-demo
CAS_DEMO=/tmp/claude-artifact-sync-demo
mkdir -p "$CAS_DEMO/bin" "$CAS_DEMO/.claude" "$CAS_DEMO/.claude-acme"
cp bin/claude-artifact-sync "$CAS_DEMO/bin/"
export HOME="$CAS_DEMO" PATH="$CAS_DEMO/bin:$PATH" PS1='$ '
unset CLAUDE_CONFIG_DIR CLAUDE_ARTIFACT_SYNC_DIR XDG_STATE_HOME XDG_CONFIG_HOME
echo '{"oauthAccount":{"organizationUuid":"11111111-1111-4111-8111-111111111111","emailAddress":"me@example.com"}}' > "$HOME/.claude.json"
echo '{"oauthAccount":{"organizationUuid":"22222222-2222-4222-8222-222222222222","emailAddress":"me@acme.example"}}' > "$HOME/.claude-acme/.claude.json"

# demo_publish <title> <n> <link key> [prepared-files-json]: what Claude Code tells the hook after a publish
demo_publish() {
  python3 - "$@" <<'PY' | claude-artifact-sync hook
import json, sys, tempfile
title, n, key = sys.argv[1:4]
f = tempfile.NamedTemporaryFile(delete=False, suffix='.html')
f.write(title.encode())
f.close()
files = json.loads(sys.argv[4]) if len(sys.argv) > 4 else [{'as': 'index.html', 'path': f.name}]
res = {'slug': f'{int(n):08d}-0000-4000-8000-000000000000', 'title': title, 'version': f'{n}-a', 'own_file_count': 1,
       'url': 'https://claude.ai/artifact/' + key, 'read': 'owner'}
print(json.dumps({'hook_event_name': 'PostToolUse', 'tool_name': 'mcp__claude-artifacts__publish_files',
                  'tool_input': {'title': title, 'files': files}, 'tool_response': [{'type': 'text', 'text': json.dumps(res)}]}))
PY
}

# what happens between the two halves of the demo
demo_artifacts() {
  demo_publish 'Q3 capacity plan' 1 8Hk2mPq4RsTuVwXy
  CLAUDE_CONFIG_DIR="$HOME/.claude-acme" claude-artifact-sync pending --json > "$HOME/p.json"
  CLAUDE_CONFIG_DIR="$HOME/.claude-acme" demo_publish 'Q3 capacity plan' 4 9Tr4eWq2AsDfGhJk \
    "$(python3 -c 'import json,sys; print(json.dumps(json.load(open(sys.argv[1]))["copy"][0]["args"]["files"]))' "$HOME/p.json")"
  CLAUDE_CONFIG_DIR="$HOME/.claude-acme" demo_publish 'Launch checklist' 2 3Bc5dEf7GhJkLmNp
  demo_publish 'API error guide' 3 6Zx9cVb2NmQwErTy
}
