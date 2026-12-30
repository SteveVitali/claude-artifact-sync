#!/usr/bin/env python3
"""Builds dist/claude-artifact-sync-extension-<version>.zip for the Chrome Web Store.

The store gives the extension its ID and refuses a manifest with "key", so that line is left out.
"""
import json
import pathlib
import zipfile

repo = pathlib.Path(__file__).resolve().parent.parent
src = repo / 'extension'
manifest = json.loads((src / 'manifest.json').read_text())
manifest.pop('key', None)
out = repo / f'dist/claude-artifact-sync-extension-{manifest["version"]}.zip'
out.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for f in sorted(src.rglob('*')):
        if f.is_file() and not f.name.startswith('.'):
            name = f.relative_to(src).as_posix()
            z.writestr(name, json.dumps(manifest, indent=2) if name == 'manifest.json' else f.read_bytes())
print(out)
