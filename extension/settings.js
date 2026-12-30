const $ = id => document.getElementById(id);

async function show() {
  const { on } = await chrome.storage.local.get('on');
  $('toggle').hidden = false;
  $('toggle').textContent = on ? 'Turn off' : 'Agree and turn on';
  $('toggle').className = on ? 'off' : '';
  $('state').textContent = on ? 'On. Reload any tab that already says “Page not found”.' : 'Off. It reads nothing until you turn it on.';
}

$('toggle').addEventListener('click', async () => {
  const { on } = await chrome.storage.local.get('on');
  await chrome.storage.local.set({ on: !on });
  show();
});

show();
chrome.runtime.sendMessage({ type: 'hello' }).then(r => {
  const ready = r?.version && r.accounts > 1;
  $('host').textContent = ready ? `Connected: version ${r.version}, ${r.accounts} accounts.`
    : r?.version ? 'Installed, but no accounts are set up yet. Run the second line:'
    : 'Not found. The extension needs it to know which copies you have:';
  $('install').hidden = !!ready;
});
