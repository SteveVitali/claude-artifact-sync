// An isolated headless Chrome with the real extension, the real command and a stand-in for claude.ai.
// Used by tests/extension.mjs and docs/media.mjs. No accounts, no network, nothing of yours is read.
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';

export const repo = path.dirname(import.meta.dirname);
export const cli = repo + '/bin/claude-artifact-sync';
const HOST = 'io.github.stevevitali.claude_artifact_sync';
export const sleep = s => new Promise(r => setTimeout(r, s * 1000));

function chrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const cache = os.homedir() + (process.platform === 'darwin' ? '/Library/Caches' : '/.cache') + '/ms-playwright';
  const dirs = fs.existsSync(cache) ? fs.readdirSync(cache).filter(d => /^chromium-\d+$/.test(d)).sort() : [];
  const tail = ['chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing', 'chrome-linux64/chrome', 'chrome-linux/chrome'];
  const all = dirs.flatMap(d => tail.map(t => `${cache}/${d}/${t}`)).concat('/usr/bin/google-chrome', '/usr/bin/chromium');
  return all.find(f => fs.existsSync(f)) ?? (() => { throw new Error('no Chrome found; set CHROME'); })();
}

/** accounts: {name: org id}. artifacts: library rows. page(key, account): the HTML the stand-in claude.ai answers with. */
export async function start({ accounts, artifacts, page }) {
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'cas-ext-'))), profile = tmp + '/profile', ext = tmp + '/ext', state = tmp + '/state';
  fs.mkdirSync(state, { mode: 0o700 });
  fs.writeFileSync(state + '/config.json', JSON.stringify({ accounts: Object.fromEntries(Object.entries(accounts).map(([n, o]) => [o, n])) }));
  const save = () => fs.writeFileSync(state + '/library.json', JSON.stringify({ seen: {}, artifacts })); save();

  fs.cpSync(repo + '/extension', ext, { recursive: true });
  const cs = fs.readFileSync(ext + '/content.js', 'utf8'); if (!cs.includes('wait(20)')) throw new Error('the poll interval moved');
  fs.writeFileSync(ext + '/content.js', cs.replace('wait(20)', 'wait(1)')); // same code, shorter wait
  const id = [...execFileSync('shasum', ['-a', '256'], { input: Buffer.from(JSON.parse(fs.readFileSync(ext + '/manifest.json')).key, 'base64') }).toString().slice(0, 32)]
    .map(c => String.fromCharCode(97 + parseInt(c, 16))).join('');
  if (!fs.readFileSync(cli, 'utf8').match(/EXTENSION_IDS = \[(.*?)\]/)[1].includes(id)) throw new Error(`the command does not allow this extension (${id})`);
  const host = on => { fs.mkdirSync(profile + '/NativeMessagingHosts', { recursive: true });
    const f = `${profile}/NativeMessagingHosts/${HOST}.json`;
    on ? fs.writeFileSync(f, JSON.stringify({ name: HOST, description: 'test', path: cli, type: 'stdio', allowed_origins: [`chrome-extension://${id}/`] })) : fs.rmSync(f, { force: true }); };

  const br = spawn(chrome(), ['--headless=new', '--remote-debugging-pipe', '--enable-unsafe-extension-debugging', '--no-first-run', '--window-size=1280,800',
    ...(process.env.CI ? ['--no-sandbox'] : []), '--user-data-dir=' + profile, 'about:blank'],
    { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], env: { ...process.env, CLAUDE_ARTIFACT_SYNC_DIR: state } });
  let n = 0, buf = ''; const pend = new Map(), b = { id, ext, tmp, save, host, artifacts, account: Object.keys(accounts)[0], loads: {}, network: [] };
  const send = b.send = (method, params = {}, sessionId) => new Promise((ok, no) => { pend.set(++n, { ok, no }); br.stdio[3].write(JSON.stringify({ id: n, method, params, sessionId }) + '\0'); });
  br.stdio[4].on('data', d => { buf += d; for (let i; (i = buf.indexOf('\0')) >= 0;) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1);
    if (m.id) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.no(new Error(m.error.message)) : p.ok(m.result); }
    else if (m.method === 'Fetch.requestPaused') { const { requestId, request } = m.params, key = request.url.split('/artifact/')[1]?.split('#')[0]; b.network.push(request.url);
      if (key) (b.loads[m.sessionId] ??= []).push(key);
      send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: 'text/html; charset=utf-8' }], body: Buffer.from(page(key, b.account)).toString('base64') }, m.sessionId).catch(() => {}); } } });
  b.tab = async url => { const { targetId } = await send('Target.createTarget', { url: 'about:blank' }); const { sessionId: s } = await send('Target.attachToTarget', { targetId, flatten: true });
    await send('Fetch.enable', { patterns: [{ urlPattern: 'http*://*' }] }, s);
    if (url.startsWith('https://claude.ai')) await send('Network.setCookie', { name: 'lastActiveOrg', value: accounts[b.account] ?? '99999999-9999-4999-8999-999999999999', url: 'https://claude.ai/' }, s);
    await send('Page.navigate', { url }, s); return s; };
  b.open = key => b.tab('https://claude.ai/artifact/' + key);
  b.js = async (s, expression) => (await send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression }, s)).result.value;
  b.size = (s, width, height, deviceScaleFactor = 1) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: false }, s);
  b.theme = (s, value) => send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value }] }, s);
  b.shot = async s => Buffer.from((await send('Page.captureScreenshot', { format: 'png' }, s)).data, 'base64');
  b.load = () => send('Extensions.loadUnpacked', { path: ext });
  b.stop = async () => {
    // ask Chrome to close, so that its helper processes are done with the profile before it is deleted
    const gone = new Promise(r => br.once('exit', r)); send('Browser.close').catch(() => {});
    const late = setTimeout(() => br.kill('SIGKILL'), 5000); await gone; clearTimeout(late);
    try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 }); } catch (e) { console.log(`note: could not remove ${tmp}: ${e.code}`); }
  };
  return b;
}

/** a library row for one account's copy */
export const copy = (slug, key) => ({ slug, url: 'https://claude.ai/artifact/' + key, version: '1-a', rev: 1 });
