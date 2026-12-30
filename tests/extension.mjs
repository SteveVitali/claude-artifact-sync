// The real extension and the real command against a pretend claude.ai.
//   node tests/extension.mjs     (CHROME=/path/to/chrome to choose one)
import { start, copy, sleep } from './harness.mjs';

const org = { default: '11111111-1111-4111-8111-111111111111', acme: '22222222-2222-4222-8222-222222222222' };
const owner = key => ({ ACMEbothKEY: 'acme', ACMEnewKEY1: 'acme', DEFTbothKEY: 'default', DEFTnewKEY1: 'default', 'aaaaaaaa-1': 'acme' })[key];
const base = { kind: 'page', rev: 1, conflict: [], content: {} };
const b = await start({
  accounts: org,
  // one page in two accounts, and one that only "acme" has
  artifacts: [
    { ...base, id: 'a', title: 'Both', head: org.acme, copies: { [org.acme]: copy('aaaaaaaa-1', 'ACMEbothKEY'), [org.default]: copy('aaaaaaaa-2', 'DEFTbothKEY') } },
    { ...base, id: 'b', title: 'New', head: org.acme, copies: { [org.acme]: copy('bbbbbbbb-1', 'ACMEnewKEY1') } }],
  page: (key, account) => owner(key) === account ? '<title>Opened</title><body>The page' : '<title>Page not found – Claude</title><body>Page not found',
});
const { send, open, tab, js } = b;
const see = s => js(s, `({at:location.pathname.split('/').pop()+location.hash,title:document.title.slice(0,14),bar:document.querySelector('[role=status]')?.textContent||''})`);
async function until(s, want) { let got; for (let i = 0; i < 40; i++) { got = await see(s).catch(() => ({})); if (Object.entries(want).every(([k, v]) => v instanceof RegExp ? v.test(got[k]) : got[k] === v)) return [true, got]; await sleep(.15); } return [false, got]; }
let bad = 0; const check = (name, ok, got) => { bad += !ok; console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : JSON.stringify(got)); };
const expect = async (name, s, want) => { const [ok, got] = await until(s, want); check(name, ok, got); };
try {
  b.host(false);
  const got = (await b.load()).id; check('the extension has its fixed ID', got === b.id, got);
  let s = await open('ACMEbothKEY'); await sleep(1.5);
  check('off until turned on: nothing happens', (await see(s)).at === 'ACMEbothKEY' && !(await see(s)).bar, await see(s));

  const set = await tab(`chrome-extension://${b.id}/settings.html`);
  const text = q => js(set, `document.getElementById('${q}').textContent`); const waitText = async (q, re) => { for (let i = 0; i < 30; i++) { if (re.test(await text(q).catch(() => ''))) return true; await sleep(.1); } return false; };
  check('settings: says when the command is missing', await waitText('host', /^Not found/), await text('host'));
  b.host(true); await send('Page.reload', {}, set);
  check('settings: connects to the command', await waitText('host', /^Connected: version .*2 accounts/), await text('host'));
  check('settings: explains itself before it is turned on', /reads nothing/.test(await text('state')) && await text('toggle') === 'Agree and turn on');
  await js(set, `document.getElementById('toggle').click()`);
  check('settings: turns on', await waitText('state', /^On/), await text('state'));

  await send('Page.reload', {}, s); await expect('default: link from acme opens the copy', s, { at: 'DEFTbothKEY', title: 'Opened', bar: '' });
  await expect('keeps the #part', await open('ACMEbothKEY#costs'), { at: 'DEFTbothKEY#costs', title: 'Opened' });
  await expect('long-form id', await open('aaaaaaaa-1'), { at: 'DEFTbothKEY', title: 'Opened' });
  s = await open('DEFTbothKEY'); await sleep(.8); check('own link loads once', b.loads[s].length === 1 && (await see(s)).title === 'Opened', b.loads[s]);
  s = await open('SomebodyElse'); await sleep(.8); check('a link that is not yours is left alone', b.loads[s].length === 1 && !(await see(s)).bar, await see(s));
  s = await open('ACMEnewKEY1'); await expect('not copied yet: says what to do', s, { at: 'ACMEnewKEY1', bar: /in your acme account and has not been copied to default yet/ });
  b.artifacts[1].copies[org.default] = copy('bbbbbbbb-2', 'DEFTnewKEY1'); b.save();
  await expect('opens the copy by itself once it exists', s, { at: 'DEFTnewKEY1', title: 'Opened' });

  b.account = 'acme'; await expect('acme: link from default opens the copy', await open('DEFTbothKEY'), { at: 'ACMEbothKEY', title: 'Opened' });
  b.account = 'other'; s = await open('DEFTbothKEY'); await sleep(.8); check('an account that does not take part is left alone', (await see(s)).at === 'DEFTbothKEY' && !(await see(s)).bar, await see(s));
  b.account = 'default'; await js(set, `document.getElementById('toggle').click()`); await waitText('state', /^Off/);
  s = await open('ACMEbothKEY'); await sleep(.8); check('turned off again: nothing happens', (await see(s)).at === 'ACMEbothKEY', await see(s));
  check('no request to anywhere but claude.ai', b.network.every(u => u.startsWith('https://claude.ai/')), b.network.filter(u => !u.startsWith('https://claude.ai/')));
} catch (e) { bad++; console.log('ERROR', e.message); }
finally { await b.stop(); }
console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
