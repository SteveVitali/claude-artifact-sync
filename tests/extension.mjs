// The real extension and the real command, in an isolated headless Chrome with a pretend claude.ai.
// No accounts, no network, nothing of yours is read.   node tests/extension.mjs   (CHROME=/path/to/chrome to choose one)
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';

const repo = path.dirname(import.meta.dirname), tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'cas-ext-')));
const HOST = 'io.github.stevevitali.claude_artifact_sync', cli = repo + '/bin/claude-artifact-sync', profile = tmp + '/profile', ext = tmp + '/ext';
const shots = process.argv[2]; // optional folder for screenshots

function chrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const cache = os.homedir() + (process.platform === 'darwin' ? '/Library/Caches' : '/.cache') + '/ms-playwright';
  const dirs = fs.existsSync(cache) ? fs.readdirSync(cache).filter(d => /^chromium-\d+$/.test(d)).sort() : [];
  const tail = ['chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing', 'chrome-linux64/chrome', 'chrome-linux/chrome'];
  const all = dirs.flatMap(d => tail.map(t => `${cache}/${d}/${t}`)).concat('/usr/bin/google-chrome', '/usr/bin/chromium');
  return all.find(f => fs.existsSync(f)) ?? (() => { throw new Error('no Chrome found; set CHROME'); })();
}

// a library with one page in two accounts and one page that only "acme" has
const org = { default: '11111111-1111-4111-8111-111111111111', acme: '22222222-2222-4222-8222-222222222222', other: '99999999-9999-4999-8999-999999999999' };
const copy = (slug, key) => ({ slug, url: 'https://claude.ai/artifact/' + key, version: '1-a', rev: 1 });
const state = tmp + '/state'; fs.mkdirSync(state, { mode: 0o700 });
fs.writeFileSync(state + '/config.json', JSON.stringify({ accounts: { [org.default]: 'default', [org.acme]: 'acme' } }));
const base = { kind: 'page', rev: 1, conflict: [], content: {} };
const lib = { seen: {}, artifacts: [
  { ...base, id: 'a', title: 'Both', head: org.acme, copies: { [org.acme]: copy('aaaaaaaa-1', 'ACMEbothKEY'), [org.default]: copy('aaaaaaaa-2', 'DEFTbothKEY') } },
  { ...base, id: 'b', title: 'New', head: org.acme, copies: { [org.acme]: copy('bbbbbbbb-1', 'ACMEnewKEY1') } }] };
const saveLib = () => fs.writeFileSync(state + '/library.json', JSON.stringify(lib)); saveLib();
const owner = key => ({ ACMEbothKEY: 'acme', ACMEnewKEY1: 'acme', DEFTbothKEY: 'default', DEFTnewKEY1: 'default', 'aaaaaaaa-1': 'acme' })[key];

fs.cpSync(repo + '/extension', ext, { recursive: true });
const cs = fs.readFileSync(ext + '/content.js', 'utf8'); if (!cs.includes('wait(20)')) throw new Error('the poll interval moved');
fs.writeFileSync(ext + '/content.js', cs.replace('wait(20)', 'wait(1)')); // same code, shorter wait
const id = [...execFileSync('shasum', ['-a', '256'], { input: Buffer.from(JSON.parse(fs.readFileSync(ext + '/manifest.json')).key, 'base64') }).toString().slice(0, 32)]
  .map(c => String.fromCharCode(97 + parseInt(c, 16))).join('');
const allowed = fs.readFileSync(cli, 'utf8').match(/EXTENSION_IDS = \[(.*?)\]/)[1];
if (!allowed.includes(id)) throw new Error(`the command does not allow this extension (${id})`);
const host = on => { fs.mkdirSync(profile + '/NativeMessagingHosts', { recursive: true });
  const f = `${profile}/NativeMessagingHosts/${HOST}.json`;
  on ? fs.writeFileSync(f, JSON.stringify({ name: HOST, description: 'test', path: cli, type: 'stdio', allowed_origins: [`chrome-extension://${id}/`] })) : fs.rmSync(f, { force: true }); };

const br = spawn(chrome(), ['--headless=new', '--remote-debugging-pipe', '--enable-unsafe-extension-debugging', '--no-first-run', '--window-size=1280,800',
  ...(process.env.CI ? ['--no-sandbox'] : []), '--user-data-dir=' + profile, 'about:blank'],
  { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], env: { ...process.env, CLAUDE_ARTIFACT_SYNC_DIR: state } });
let n = 0, buf = '', account = 'default'; const pend = new Map(), loads = {}, network = [];
const send = (method, params = {}, sessionId) => new Promise((ok, no) => { pend.set(++n, { ok, no }); br.stdio[3].write(JSON.stringify({ id: n, method, params, sessionId }) + '\0'); });
br.stdio[4].on('data', d => { buf += d; for (let i; (i = buf.indexOf('\0')) >= 0;) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1);
  if (m.id) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.no(new Error(m.error.message)) : p.ok(m.result); }
  else if (m.method === 'Fetch.requestPaused') { const { requestId, request } = m.params, key = request.url.split('/artifact/')[1]?.split('#')[0]; network.push(request.url);
    if (key) (loads[m.sessionId] ??= []).push(key);
    const body = `<title>${owner(key) === account ? 'Opened' : 'Page not found – Claude'}</title><meta charset=utf-8><body style="margin:0;background:#262624;color:#eee;font:16px system-ui;display:grid;place-items:center;height:100vh">${owner(key) === account ? 'The page' : 'Page not found'}`;
    send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: 'text/html; charset=utf-8' }], body: Buffer.from(body).toString('base64') }, m.sessionId).catch(() => {}); } } });
const sleep = s => new Promise(r => setTimeout(r, s * 1000));
async function tab(url) { const { targetId } = await send('Target.createTarget', { url: 'about:blank' }); const { sessionId: s } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Fetch.enable', { patterns: [{ urlPattern: 'http*://*' }] }, s); if (url.startsWith('https://claude.ai')) await send('Network.setCookie', { name: 'lastActiveOrg', value: org[account], url: 'https://claude.ai/' }, s);
  await send('Page.navigate', { url }, s); return s; }
const open = key => tab('https://claude.ai/artifact/' + key);
const js = async (s, expression) => (await send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression }, s)).result.value;
const see = s => js(s, `({at:location.pathname.split('/').pop()+location.hash,title:document.title.slice(0,14),bar:document.querySelector('[role=status]')?.textContent||''})`);
async function until(s, want) { let got; for (let i = 0; i < 40; i++) { got = await see(s).catch(() => ({})); if (Object.entries(want).every(([k, v]) => v instanceof RegExp ? v.test(got[k]) : got[k] === v)) return [true, got]; await sleep(.15); } return [false, got]; }
let bad = 0; const check = (name, ok, got) => { bad += !ok; console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : JSON.stringify(got)); };
const expect = async (name, s, want) => { const [ok, got] = await until(s, want); check(name, ok, got); };
const shot = async (s, name) => { if (shots) fs.writeFileSync(`${shots}/${name}.png`, Buffer.from((await send('Page.captureScreenshot', { format: 'png' }, s)).data, 'base64')); };
try {
  host(false);
  const got = (await send('Extensions.loadUnpacked', { path: ext })).id; check('the extension has its fixed ID', got === id, got);
  let s = await open('ACMEbothKEY'); await sleep(1.5);
  check('off until turned on: nothing happens', (await see(s)).at === 'ACMEbothKEY' && !(await see(s)).bar, await see(s));

  const set = await tab(`chrome-extension://${id}/settings.html`);
  const text = q => js(set, `document.getElementById('${q}').textContent`); const waitText = async (q, re) => { for (let i = 0; i < 30; i++) { if (re.test(await text(q).catch(() => ''))) return true; await sleep(.1); } return false; };
  check('settings: says when the command is missing', await waitText('host', /^Not found/), await text('host'));
  host(true); await send('Page.reload', {}, set);
  check('settings: connects to the command', await waitText('host', /^Connected: version .*2 accounts/), await text('host'));
  check('settings: explains itself before it is turned on', /reads nothing/.test(await text('state')) && await text('toggle') === 'Agree and turn on');
  await shot(set, 'settings-off'); await js(set, `document.getElementById('toggle').click()`);
  check('settings: turns on', await waitText('state', /^On/), await text('state')); await shot(set, 'settings-on');

  await send('Page.reload', {}, s); await expect('default: link from acme opens the copy', s, { at: 'DEFTbothKEY', title: 'Opened', bar: '' });
  await expect('keeps the #part', await open('ACMEbothKEY#costs'), { at: 'DEFTbothKEY#costs', title: 'Opened' });
  await expect('long-form id', await open('aaaaaaaa-1'), { at: 'DEFTbothKEY', title: 'Opened' });
  s = await open('DEFTbothKEY'); await sleep(.8); check('own link loads once', loads[s].length === 1 && (await see(s)).title === 'Opened', loads[s]);
  s = await open('SomebodyElse'); await sleep(.8); check('a link that is not yours is left alone', loads[s].length === 1 && !(await see(s)).bar, await see(s));
  s = await open('ACMEnewKEY1'); await expect('not copied yet: says what to do', s, { at: 'ACMEnewKEY1', bar: /in your acme account and has not been copied to default yet/ }); await shot(s, 'not-copied');
  lib.artifacts[1].copies[org.default] = copy('bbbbbbbb-2', 'DEFTnewKEY1'); saveLib();
  await expect('opens the copy by itself once it exists', s, { at: 'DEFTnewKEY1', title: 'Opened' });

  account = 'acme'; await expect('acme: link from default opens the copy', await open('DEFTbothKEY'), { at: 'ACMEbothKEY', title: 'Opened' });
  account = 'other'; s = await open('DEFTbothKEY'); await sleep(.8); check('an account that does not take part is left alone', (await see(s)).at === 'DEFTbothKEY' && !(await see(s)).bar, await see(s));
  account = 'default'; await js(set, `document.getElementById('toggle').click()`); await waitText('state', /^Off/);
  s = await open('ACMEbothKEY'); await sleep(.8); check('turned off again: nothing happens', (await see(s)).at === 'ACMEbothKEY', await see(s));
  check('no request to anywhere but claude.ai', network.every(u => u.startsWith('https://claude.ai/')), network.filter(u => !u.startsWith('https://claude.ai/')));
} catch (e) { bad++; console.log('ERROR', e.message); }
finally { const gone = new Promise(r => br.once('exit', r)); br.kill(); await gone; fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 }); }
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
