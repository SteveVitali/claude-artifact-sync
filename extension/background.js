// The only place that talks to the claude-artifact-sync command on this computer. Nothing here uses the network.
const HOST = 'io.github.stevevitali.claude_artifact_sync';

const native = msg => chrome.runtime.sendNativeMessage(HOST, msg);

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (sender.id !== chrome.runtime.id) return;
  const page = sender.url?.startsWith(chrome.runtime.getURL(''));
  (async () => {
    if (msg?.type === 'hello' && page) return native({ type: 'hello' });
    const { on } = await chrome.storage.local.get('on');
    if (!on || msg?.type !== 'find') return {};
    return native({ type: 'find', key: String(msg.key).slice(0, 64), org: String(msg.org).slice(0, 64) });
  })().then(reply, e => reply({ error: String(e?.message || e) }));
  return true;
});

const settings = () => chrome.tabs.create({ url: chrome.runtime.getURL('settings.html') });
chrome.action.onClicked.addListener(settings);
chrome.runtime.onInstalled.addListener(({ reason }) => { if (reason === 'install') settings(); });
