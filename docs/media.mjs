// Makes the pictures in docs/media: the README animation, the store screenshots and the preview cards.
//   node docs/media.mjs      (needs ffmpeg)
// The browser pages are captured from the real extension and command, running against a stand-in for claude.ai
// with made-up accounts. The window frames, captions and Claude Code lines are drawn around them.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { start, copy, repo, sleep } from '../tests/harness.mjs';

const out = repo + '/docs/media/', org = { default: '11111111-1111-4111-8111-111111111111', acme: '22222222-2222-4222-8222-222222222222' };
const ACME = '3Bc5dEf7GhJkLmNp', MINE = '9Tr4eWq2AsDfGhJk', font = 'system-ui,-apple-system,sans-serif', mono = 'ui-monospace,SFMono-Regular,Menlo,monospace';
const checklist = `<!DOCTYPE html><title>Launch checklist</title><style>body{margin:0;font:19px/1.45 ${font};color:#1b2430;background:#fff}header{background:#24407a;color:#fff;padding:34px 36px 28px}h1{margin:0;font-size:38px;line-height:1.05}header p{margin:8px 0 0}ul{list-style:none;margin:0;padding:14px 36px}li{display:flex;gap:14px;align-items:center;padding:13px 0;border-bottom:1px solid #dfe4ec}li::before{content:'';width:22px;height:22px;border-radius:5px;border:2px solid #24407a;box-sizing:border-box;flex:none}li.d::before{background:#24407a}li b{margin-left:auto;font-weight:500;color:#5a6779}</style>
<header><h1>Launch checklist</h1><p>Two of five done</p></header><ul><li class=d>Load test at twice the peak<b>Mon</b><li class=d>Status page drafted<b>Tue</b><li>Rollback rehearsed<b>Wed</b><li>Support team briefed<b>Thu</b><li>Go or no-go<b>Fri</b></ul>`;
const missing = `<!DOCTYPE html><title>Page not found</title><style>body{margin:0;height:100vh;display:grid;place-content:center;text-align:center;font:18px/1.5 ${font};color:#3c4653;background:#f3f4f6}h1{font-size:28px;margin:0 0 6px;color:#1b2430}p{margin:0}</style><h1>Page not found</h1><p>It may not be shared with you.</p>`;

const b = await start({
  accounts: org, page: (key, account) => ({ [ACME]: 'acme', [MINE]: 'default' })[key] === account ? checklist : missing,
  artifacts: [{ id: 'a', title: 'Launch checklist', kind: 'page', rev: 1, conflict: [], content: {}, head: org.acme, copies: { [org.acme]: copy('aaaaaaaa-1', ACME) } }],
});
const uri = png => 'data:image/png;base64,' + png.toString('base64');
async function wait(s, expression) { for (let i = 0; i < 60; i++) { if (await b.js(s, expression).catch(() => false)) return; await sleep(.1); } throw new Error('never happened: ' + expression); }
try {
  // --- the real thing
  b.host(true); await b.load();
  const set = await b.tab(`chrome-extension://${b.id}/settings.html`); await b.size(set, 1280, 800); await b.theme(set, 'light');
  await wait(set, `/^Connected/.test(document.getElementById('host').textContent)`);
  fs.writeFileSync(out + 'store-3-settings.png', await b.shot(set));
  await b.size(set, 720, 640, 2); fs.writeFileSync(out + 'settings.png', await b.shot(set));
  await b.js(set, `document.getElementById('toggle').click()`); await sleep(.3);
  const W = 640, H = 536, page = await b.open(ACME); await b.size(page, W, H, 2);
  await wait(page, `!!document.querySelector('[role=status]')`); const notCopied = uri(await b.shot(page));
  b.artifacts[0].copies[org.default] = copy('aaaaaaaa-2', MINE); b.save();
  await wait(page, `document.title==='Launch checklist' && location.pathname.endsWith('${MINE}')`); const opened = uri(await b.shot(page));

  // --- the stage around it
  const icon = uri(fs.readFileSync(repo + '/extension/icons/128.png'));
  const html = `<!DOCTYPE html><meta charset=utf-8><style>*{box-sizing:border-box}body{margin:0;width:1280px;height:800px;background:#0c3834;color:#fff;font:20px/1.45 ${font};overflow:hidden}
#cap{position:absolute;left:40px;top:34px;right:40px;font-size:38px;line-height:1.1;font-weight:650;letter-spacing:-.01em}
.win{position:absolute;top:118px;height:642px;border-radius:12px;overflow:hidden;background:#0f1b1a}.bar{height:52px;display:flex;align-items:center;gap:12px;padding:0 16px;font-size:18px}
#term{left:40px;width:520px}#term .bar{background:#1b2b29}#lines{padding:18px 20px;font:19px/1.6 ${mono};white-space:pre-wrap;overflow-wrap:anywhere}
#web{left:584px;width:656px;padding:0 8px 8px;background:#d9e2e1;color:#1b2430}#web .bar{padding:0 8px;height:98px;flex-wrap:wrap;gap:7px 12px;align-content:center}
#url{flex:1 0 100%;background:#fff;border-radius:18px;height:36px;line-height:36px;padding:0 16px;font-size:17px;white-space:nowrap}#url b{font-weight:600;background:#b9ece5;border-radius:4px;padding:2px 3px}
#view{width:${W}px;height:${H}px;background:#fff;display:block}.who{margin-left:auto;border-radius:14px;padding:1px 13px;font-size:17px;font-weight:600;color:#0f1b1a}.acme{background:#f6bd55}.default{background:#5fd0c3}
.dim{color:#8fa5a2}.u{color:#5fd0c3}.cur{display:inline-block;width:10px;height:21px;vertical-align:-4px;background:#fff}</style>
<div id=cap></div><div class=win id=term><div class=bar>Claude Code<span class=who id=t></span></div><div id=lines></div></div>
<div class=win id=web><div class=bar>Chrome<span class="who default">default</span><div id=url></div></div><img id=view></div>
<script>window.show=s=>{cap.textContent=s.cap;t.textContent=s.who;t.className='who '+s.who;lines.innerHTML=s.lines;url.innerHTML=s.url||'<span style="color:#7a8785">New tab</span>';view.style.visibility=s.img?'visible':'hidden';if(s.img)view.src=s.img;return view.decode?.().catch(()=>{})}</script>`;
  const stage = await b.tab('about:blank'); await b.size(stage, 1280, 800);
  await b.send('Page.setDocumentContent', { frameId: (await b.send('Page.getFrameTree', {}, stage)).frameTree.frame.id, html }, stage);

  const frames = [], cur = '<span class=cur></span>', link = k => `<span class=dim>claude.ai/artifact/</span>${k}`;
  let s = { cap: '', who: 'acme', lines: '', url: '', img: '' };
  const add = async (secs, change = {}) => { Object.assign(s, change); await b.js(stage, `show(${JSON.stringify(s)})`); const f = `${b.tmp}/f${String(frames.length).padStart(3, '0')}.png`; fs.writeFileSync(f, await b.shot(stage)); frames.push([f, secs]); return f; };
  const type = async (before, text) => { for (let i = 0; i <= text.length; i += 2) await add(.06, { lines: before + '&gt; ' + text.slice(0, i) + cur }); await add(.45, { lines: before + '&gt; ' + text + cur }); };

  await add(.5, { cap: 'You make an artifact in one account.', lines: '&gt; ' + cur });
  await type('', 'make a launch checklist page');
  await add(1.9, { lines: `&gt; make a launch checklist page\n\n<span class=u>●</span> Your page is ready:\n  ${link(ACME)}\n\n&gt; ${cur}` });
  await add(.7, { cap: 'Its link does not open in your other account.', url: link(ACME) });
  const dead = await add(3.4, { img: notCopied });
  await add(.8, { cap: 'Copy it there with one command.', who: 'default', lines: '&gt; ' + cur });
  await type('', '/claude-artifact-sync');
  await add(1.1, { lines: `&gt; /claude-artifact-sync\n\n<span class=u>●</span> Looking over 1 page…` });
  await add(.9, { lines: `&gt; /claude-artifact-sync\n\n<span class=u>●</span> Copied to this account:\n  Launch checklist\n\n&gt; ${cur}` });
  const done = await add(4.2, { cap: 'Now the same link opens your own copy.', url: `<span class=dim>claude.ai/artifact/</span><b>${MINE}</b>`, img: opened });
  fs.copyFileSync(done, out + 'store-1-opens-your-copy.png'); fs.copyFileSync(dead, out + 'store-2-not-copied-yet.png');

  // one PNG per state with its duration, then a single palette for all of them
  const list = b.tmp + '/list.txt'; fs.writeFileSync(list, frames.map(([f, d]) => `file '${f}'\nduration ${d}`).join('\n') + `\nfile '${frames.at(-1)[0]}'\n`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-vf', 'fps=16,scale=1100:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', out + 'demo.gif']);

  // --- cards
  const card = async (w, h, body, file) => { const s = await b.tab('about:blank'); await b.size(s, w, h); await b.send('Page.setDocumentContent', { frameId: (await b.send('Page.getFrameTree', {}, s)).frameTree.frame.id,
    html: `<!DOCTYPE html><meta charset=utf-8><style>*{box-sizing:border-box}body{margin:0;width:${w}px;height:${h}px;background:#0c3834;color:#fff;font-family:${font};overflow:hidden}</style>${body}` }, s); await sleep(.2); fs.writeFileSync(out + file, await b.shot(s)); };
  const sheet = n => `<span style="display:inline-block;background:#fff;border-radius:${n}px;padding:${n}px;line-height:0"><img src="${icon}" width=${n * 6}></span>`;
  await card(440, 280, `<div style="padding:34px">${sheet(12)}<div style="font-size:36px;line-height:1.08;font-weight:650;margin-top:22px">Artifact links that open in every account</div></div>`, 'store-tile-440x280.png');
  await card(1280, 640, `<div style="padding:84px 90px">${sheet(18)}<div style="font-size:74px;font-weight:680;letter-spacing:-.02em;margin-top:40px">claude-artifact-sync</div><div style="font-size:37px;line-height:1.3;margin-top:16px;color:#cfe8e4;max-width:1000px">Your Claude artifacts in each of your accounts, with links that open in whichever one you are signed in to.</div></div>`, 'social-preview.png');
} finally { await b.stop(); }
for (const f of fs.readdirSync(out)) console.log(f, Math.round(fs.statSync(path.join(out, f)).size / 1024) + ' KB');
process.exit(0);
