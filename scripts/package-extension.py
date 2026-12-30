#!/usr/bin/env python3
"""Packs extension/ into two zips in dist/.

claude-artifact-sync-extension.zip   attached to each GitHub release, to unzip and load unpacked. Its manifest
                                     keeps "key", which fixes the extension's ID: the command refuses unknown IDs.
chrome-web-store-<version>.zip       for the Chrome Web Store, which assigns its own ID, so without "key".
"""
import json
import pathlib
import zipfile

repo = pathlib.Path(__file__).resolve().parent.parent
src = repo / 'extension'
manifest = json.loads((src / 'manifest.json').read_text())
store = {k: v for k, v in manifest.items() if k != 'key'}
(repo / 'dist').mkdir(exist_ok=True)
for name, m, top in [('claude-artifact-sync-extension.zip', manifest, 'claude-artifact-sync-extension/'),
                     (f'chrome-web-store-{manifest["version"]}.zip', store, '')]:
    out = repo / 'dist' / name
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
        for f in sorted(src.rglob('*')):
            if f.is_file() and not f.name.startswith('.'):
                rel = f.relative_to(src).as_posix()
                z.writestr(top + rel, json.dumps(m, indent=2) if rel == 'manifest.json' else f.read_bytes())
    print(out)
