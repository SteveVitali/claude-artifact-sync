(async () => {
  // Off until you turn it on in the settings page. Nothing on the page is read before that.
  if (!(await chrome.storage.local.get('on')).on) return;

  const key = (location.pathname.match(/\/artifacts?\/([^/]+)/) || [])[1];
  if (!key) return;
  const org = () => (document.cookie.match(/(?:^|; )lastActiveOrg=([^;]+)/) || [])[1] || '';
  const ask = () => chrome.runtime.sendMessage({ type: 'find', key, org: org() }).catch(() => ({}));
  const go = r => {
    // The copy belongs to the signed-in account, so it is never sent on again.
    if (!/^[A-Za-z0-9-]{8,64}$/.test(r?.to || '') || r.to === key) return false;
    location.replace('https://claude.ai/artifact/' + r.to + location.hash);
    return true;
  };
  const wait = s => new Promise(f => setTimeout(f, s * 1000));

  const r = await ask();
  if (go(r) || !r?.missing) return;

  const bar = document.createElement('div');
  bar.setAttribute('role', 'status');
  bar.style.cssText = 'position:fixed;z-index:9999;left:50%;top:16px;transform:translateX(-50%);max-width:min(560px,92vw);padding:12px 16px;border-radius:8px;background:#fff;color:#111;border:1px solid #999;font:15px/1.45 system-ui,sans-serif';
  bar.textContent = r.deleted
    ? `This artifact is in your ${r.from} account. Its copy in ${r.account} was deleted.`
    : `This artifact is in your ${r.from} account and has not been copied to ${r.account} yet. To copy it, type /claude-artifact-sync in a Claude Code session signed in to ${r.account}. This tab then opens the copy.`;
  await new Promise(f => (document.body ? f() : addEventListener('DOMContentLoaded', f, { once: true })));
  document.documentElement.append(bar);
  for (let i = 0; i < 45 && !r.deleted; i++) {
    await wait(20);
    if (go(await ask())) return;
  }
})();
