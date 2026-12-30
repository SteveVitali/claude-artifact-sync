"""Runs the real command in a throwaway HOME with three made-up accounts and a pretend claude.ai.

The tool results have the exact shape Claude Code 2.1.358 hands to a PostToolUse hook. Nothing here
touches the real ~/.claude, a browser or the network.   python3 -m unittest discover tests
"""
import hashlib
import json
import os
import pathlib
import shutil
import stat
import struct
import subprocess
import sys
import tempfile
import unittest

CLI = str(pathlib.Path(__file__).resolve().parent.parent / 'bin/claude-artifact-sync')
ORG = {'default': '11111111-1111-4111-8111-111111111111', 'acme': '22222222-2222-4222-8222-222222222222',
       'lab': '33333333-3333-4333-8333-333333333333'}


def digest(b):
    return hashlib.sha256(b).hexdigest()


class Case(unittest.TestCase):
    def setUp(self):
        self.tmp = pathlib.Path(tempfile.mkdtemp(prefix='cas test ')).resolve()  # a path with a space
        self.home = self.tmp / 'home'
        self.dir = self.tmp / 'state'
        self.env = {'HOME': str(self.home), 'PATH': os.environ['PATH'], 'CLAUDE_ARTIFACT_SYNC_DIR': str(self.dir)}
        for n, org in ORG.items():
            d = self.home / ('.claude' if n == 'default' else f'.claude-{n}')
            d.mkdir(parents=True)
            record = self.home / '.claude.json' if n == 'default' else d / '.claude.json'
            record.write_text(json.dumps({'oauthAccount': {'organizationUuid': org, 'emailAddress': f'{n}@example.com', 'organizationType': 'claude_max'}}))
        self.server, self.clock = {}, 1000
        self.addCleanup(shutil.rmtree, self.tmp, True)

    # --- helpers
    def run_cli(self, *args, account='default', stdin=None, code=0, **env):
        e = dict(self.env, **env)
        if account != 'default':
            e['CLAUDE_CONFIG_DIR'] = str(self.home / f'.claude-{account}')
        p = subprocess.run([sys.executable, CLI, *args], input=stdin, capture_output=True, text=True, env=e)
        self.assertEqual(p.returncode, code, p.stderr + p.stdout)
        return p.stdout if code == 0 else p.stderr + p.stdout

    def ready(self, *accounts):
        self.run_cli('setup', '--no-chrome', *(accounts or ORG))

    def hook(self, account, tool, inp, answer, **env):
        event = {'hook_event_name': 'PostToolUse', 'tool_name': f'mcp__claude-artifacts__{tool}', 'tool_input': inp,
                 'tool_response': answer if isinstance(answer, list) else
                 [{'type': 'text', 'text': json.dumps(answer)}, {'type': 'text', 'text': 'When you tell the user, say {it}.'}]}
        out = self.run_cli('hook', account=account, stdin=json.dumps(event), **env)
        self.assertEqual(out, '')
        self.assertFalse((self.dir / 'last-error').exists() and (self.dir / 'last-error').read_text())

    def live(self, account, slug):
        """store a new version on the pretend server and return the answer the real one gives"""
        self.clock += 1
        a = self.server[slug]
        a.update(version=f'{self.clock}-ab12', account=account)
        return {'read': a.get('read', 'owner'), 'slug': slug, 'title': a['title'], 'url': 'https://claude.ai/artifact/' + a['key'],
                'version': a['version'], 'own_file_count': len(a['files']), 'history': [a['version']]}

    def publish(self, account, files, slug=None, tell=True, **inp):
        """publish_files, as Claude would call it"""
        src = pathlib.Path(tempfile.mkdtemp(dir=self.tmp))
        rows = []
        for i, (p, b) in enumerate(files.items()):
            (src / str(i)).write_bytes(b.encode())
            rows.append({'as': p, 'path': str(src / str(i))})
        return self.call_publish(account, dict(inp, files=rows, **({'slug': slug} if slug else {'title': inp.get('title', 'Page')})), tell)

    def call_publish(self, account, args, tell=True):
        new = {f['as']: pathlib.Path(f['path']).read_bytes() for f in args['files']}
        slug = args.get('slug')
        if slug:
            self.assertEqual(self.server[slug]['account'], account, 'published to an artifact of another account')
            self.assertEqual(args['base_version'], self.server[slug]['version'], 'the real server refuses this')
            old = {} if args.get('mode') == 'replace' else self.server[slug]['files']
            self.server[slug]['files'] = {k: v for k, v in dict(old, **new).items() if k not in args.get('remove', [])}
        else:
            n = len(self.server) + 1
            slug = f'{n:08x}-0000-4000-8000-000000000000'
            self.server[slug] = {'files': new, 'title': args['title'], 'key': f'KEY{n:05d}xyz'}
        answer = self.live(account, slug)
        if tell:
            self.hook(account, 'publish_files', args, answer)
        return slug

    def pending(self, account):
        return json.loads(self.run_cli('pending', '--json', account=account))

    def sync(self, account):
        """what the skill does: publish exactly what `pending` says"""
        rows = self.pending(account)['copy']
        return [self.call_publish(account, r['args']) for r in rows]

    def where(self, account):
        return {s: a for s, a in self.server.items() if a['account'] == account}

    def body(self, account, i=0, path='index.html'):
        return list(self.where(account).values())[i]['files'][path].decode()

    def link(self, slug):
        return 'https://claude.ai/artifact/' + self.server[slug]['key']


class Copying(Case):
    def setUp(self):
        super().setUp()
        self.ready()

    def test_new_page_reaches_every_account_once(self):
        self.publish('default', {'index.html': '<h1>a</h1>', 'css/x.css': 'b{}'}, title='Guide')
        for n in ('acme', 'lab'):
            self.sync(n)
            self.assertEqual(self.where(n).popitem()[1]['files'], {'index.html': b'<h1>a</h1>', 'css/x.css': b'b{}'})
        for n in ORG:
            self.assertEqual(self.pending(n)['copy'], [])
        self.assertEqual(len(self.server), 3)

    def test_edits_travel_from_any_account(self):
        s = self.publish('default', {'index.html': 'one'})
        self.sync('acme')
        self.sync('lab')
        c = next(iter(self.where('acme')))
        self.publish('acme', {'index.html': 'two'}, slug=c, base_version=self.server[c]['version'])
        self.assertEqual([r['args']['slug'] for r in self.pending('default')['copy']], [s])
        self.sync('default')
        self.sync('lab')
        self.assertEqual({self.body(n) for n in ORG}, {'two'})
        self.assertEqual(len(self.server), 3)

    def test_patch_keeps_and_removes_other_files(self):
        s = self.publish('default', {'index.html': 'i', 'a.js': 'a', 'b.js': 'b'})
        self.publish('default', {'a.js': 'A'}, slug=s, base_version=self.server[s]['version'], remove=['b.js'])
        self.sync('acme')
        self.assertEqual(self.where('acme').popitem()[1]['files'], {'index.html': b'i', 'a.js': b'A'})

    def test_edit_version(self):
        s = self.publish('default', {'index.html': 'red green blue'})
        base = self.server[s]['version']
        self.server[s]['files'] = {'index.html': b'red GREEN blue'}
        self.hook('default', 'edit_version', {'slug': s, 'base_version': base, 'edits': [{'old_text': 'green', 'new_text': 'GREEN'}]}, self.live('default', s))
        self.sync('acme')
        self.assertEqual(self.body('acme'), 'red GREEN blue')

    def test_publish_version(self):
        self.server['s' * 8] = {'files': {'index.html': b'<p>hi'}, 'title': 'T', 'key': 'KEYabcdefgh'}
        self.hook('default', 'publish_version', {'title': 'T', 'content': '<p>hi'}, self.live('default', 's' * 8))
        self.sync('acme')
        self.assertEqual(self.body('acme'), '<p>hi')

    def test_links_point_at_the_same_account(self):
        a = self.publish('default', {'index.html': 'first'}, title='A')
        self.sync('acme')
        self.publish('default', {'index.html': f'<a href="{self.link(a)}">'}, title='B')
        self.sync('acme')
        mine = next(iter(self.where('acme')))
        self.assertEqual(self.body('acme', 1), f'<a href="{self.link(mine)}">')

    def test_changed_in_two_accounts_is_never_overwritten(self):
        s = self.publish('default', {'index.html': 'one'})
        self.sync('acme')
        c = next(iter(self.where('acme')))
        self.publish('default', {'index.html': 'mine'}, slug=s, base_version=self.server[s]['version'])
        self.publish('acme', {'index.html': 'theirs'}, slug=c, base_version=self.server[c]['version'])
        for n in ORG:
            self.assertEqual(self.pending(n)['copy'], [])
            self.assertIn('changed in default and acme', self.pending(n)['held'][0]['why'])
        self.run_cli('resolve', self.link(s), '--keep', 'acme')
        self.sync('default')
        self.sync('lab')
        self.assertEqual({self.body(n) for n in ORG}, {'theirs'})

    def test_deleted_is_not_recreated(self):
        s = self.publish('default', {'index.html': 'one'})
        self.sync('acme')
        c = next(iter(self.where('acme')))
        self.hook('acme', 'delete_artifact', {'slug': c}, {'deleted': True})
        self.publish('default', {'index.html': 'two'}, slug=s, base_version=self.server[s]['version'])
        self.assertEqual(self.pending('acme')['copy'], [])
        self.assertEqual(len(self.pending('lab')['copy']), 1)

    def test_shared_copy_is_left_alone(self):
        s = self.publish('default', {'index.html': 'one'})
        self.sync('acme')
        c = next(iter(self.where('acme')))
        self.hook('acme', 'list_artifacts', {}, {'artifacts': [{'slug': c, 'rel': 'mine', 'version': self.server[c]['version'], 'link_fails_for': 'nobody'}]})
        self.publish('default', {'index.html': 'two'}, slug=s, base_version=self.server[s]['version'])
        p = self.pending('acme')
        self.assertEqual((p['copy'], len(p['skipped'])), ([], 1))

    def test_altered_or_partial_copy_is_done_again(self):
        self.publish('default', {'index.html': 'one', 'b.css': 'x'})
        args = self.pending('acme')['copy'][0]['args']
        pathlib.Path(args['files'][1]['path']).write_text('changed by the model')
        slug = self.call_publish('acme', args)
        again = self.pending('acme')['copy']
        self.assertEqual((again[0]['why'], again[0]['args']['slug']), ('update', slug))
        self.call_publish('acme', dict(again[0]['args'], files=again[0]['args']['files'][:1]))
        self.assertEqual(len(self.pending('acme')['copy']), 1)
        self.sync('acme')
        self.assertEqual((self.pending('acme')['copy'], self.where('acme')[slug]['files']['index.html']), ([], b'one'))

    def test_changed_while_being_copied(self):
        s = self.publish('default', {'index.html': 'one'})
        args = self.pending('acme')['copy'][0]['args']
        self.publish('default', {'index.html': 'two'}, slug=s, base_version=self.server[s]['version'])
        self.call_publish('acme', args)
        self.assertEqual(self.pending('acme')['copy'][0]['why'], 'update')
        self.sync('acme')
        self.assertEqual(self.body('acme'), 'two')

    def test_two_accounts_prepare_at_once(self):
        self.publish('default', {'index.html': 'one'})
        a, b = self.pending('acme')['copy'][0]['args'], self.pending('lab')['copy'][0]['args']
        self.call_publish('acme', a)
        self.call_publish('lab', b)
        self.assertEqual([self.pending(n)['copy'] for n in ORG], [[], [], []])

    def test_what_cannot_be_copied_is_held(self):
        self.publish('default', {'index.html': 'const db = claude.db'})
        self.publish('default', {'index.html': '<img src="_blob/' + 'a' * 32 + '">'})
        p = self.pending('acme')
        self.assertEqual((p['copy'], len(p['held'])), ([], 2))


class Reading(Case):
    """content the hook could not see is read by the account that has it"""

    def setUp(self):
        super().setUp()
        self.ready()

    def read(self, account, slug, spoil=False):
        a = self.server[slug]
        rows = [{'path': p, 'size': len(b), 'content_type': 'text/html', 'sha256': digest(b)} for p, b in a['files'].items()]
        self.hook(account, 'list_files', {'slug': slug}, {'version_note': 'x', 'files': rows, 'version': a['version']})
        text = []
        for p, b in a['files'].items():
            f = self.tmp / 'saved files' / slug / p
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_bytes(b + b'!' * spoil)
            text.append({'type': 'text', 'text': f'[Resource from claude-artifacts at artifact://{slug}/{p}] Binary content (text/html, 1KB) saved to {f}'})
        self.hook(account, 'read_file', {'slug': slug, 'paths': list(a['files'])}, [{'type': 'text', 'text': '{"notice":"n","files":[]}'}] + text)

    def listed(self, account, **more):
        rows = [dict({'slug': s, 'title': a['title'], 'version': a['version'], 'rel': 'mine', 'url': self.link(s), 'link_fails_for': 'everyone but the user'}, **more)
                for s, a in self.where(account).items()]
        self.hook(account, 'list_artifacts', {'limit': 500}, [{'type': 'text', 'text': '<artifact-content-authored-by-others/>\nnote'}, {'type': 'text', 'text': json.dumps({'artifacts': rows})}])

    def test_older_artifacts_join_only_when_asked(self):
        s = self.publish('default', {'index.html': 'old', 'x/y.js': '1'}, tell=False)
        self.listed('default')
        p = self.pending('default')
        self.assertEqual((p['read'], p['untracked']), ([], 1))
        self.run_cli('track', '--all')
        self.assertEqual(self.pending('acme')['copy'], [])
        self.assertIn('in default first', self.pending('acme')['waiting'][0]['why'])
        self.assertEqual([r['slug'] for r in self.pending('default')['read']], [s])
        self.read('default', s, spoil=True)
        self.assertEqual(len(self.pending('default')['read']), 1, 'a wrong checksum is not accepted')
        self.read('default', s)
        self.sync('acme')
        self.assertEqual(self.where('acme').popitem()[1]['files'], {'index.html': b'old', 'x/y.js': b'1'})

    def test_copy_made_by_hand_is_recognised(self):
        a = self.publish('default', {'index.html': 'same'}, tell=False)
        b = self.publish('acme', {'index.html': 'same'}, tell=False)
        for n, s in (('default', a), ('acme', b)):
            self.listed(n)
            self.run_cli('track', '--all', account=n)
            self.read(n, s)
        self.assertEqual([self.pending(n)['copy'] for n in ('default', 'acme')], [[], []])
        self.assertEqual(len(self.pending('lab')['copy']), 1)

    def test_changed_on_the_website(self):
        s = self.publish('default', {'index.html': 'one'})
        self.sync('acme')
        self.server[s]['files'] = {'index.html': b'two'}
        self.live('default', s)
        self.listed('default')
        self.assertEqual(len(self.pending('default')['read']), 1)
        self.read('default', s)
        self.sync('acme')
        self.assertEqual(self.body('acme'), 'two')

    def test_an_old_listing_changes_nothing(self):
        s = self.publish('default', {'index.html': 'one'})
        self.sync('acme')
        self.hook('default', 'list_artifacts', {}, {'artifacts': [{'slug': s, 'rel': 'mine', 'version': '5-ab', 'link_fails_for': 'everyone but the user'}]})
        self.assertEqual((self.pending('default')['read'], self.pending('acme')['copy']), ([], []))

    def test_first_edit_of_an_older_artifact(self):
        one, two = (self.publish('default', f, tell=False) for f in ({'index.html': 'old'}, {'index.html': 'old', 'a.js': '1'}))
        self.listed('default')
        self.run_cli('track', '--all')
        for s in (one, two):
            self.publish('default', {'index.html': 'new'}, slug=s, base_version=self.server[s]['version'])
        self.assertEqual([r['slug'] for r in self.pending('default')['read']], [two], 'only the one with a file that was not published')
        self.sync('acme')
        self.assertEqual([a['files'] for a in self.where('acme').values()], [{'index.html': b'new'}])

    def test_an_edit_that_cannot_be_followed_is_read(self):
        s = self.publish('default', {'index.html': 'one'})
        self.hook('default', 'edit_version', {'slug': s, 'base_version': self.server[s]['version'], 'title': 'New name', 'edits': []}, self.live('default', s))
        self.assertEqual((self.pending('acme')['copy'], len(self.pending('default')['read'])), ([], 1))

    def test_decks_and_docs_are_reported(self):
        self.publish('default', {'index.html': 'deck'}, tell=False)
        self.listed('default', made_from_type=True)
        self.run_cli('track', '--all')
        p = self.pending('acme')
        self.assertEqual((p['copy'], p['waiting']), ([], []))
        self.assertIn('not supported', p['held'][0]['why'])


class Boundaries(Case):
    def test_an_account_that_was_not_chosen_is_never_recorded(self):
        self.ready('default', 'acme')
        self.publish('lab', {'index.html': 'secret'})
        self.assertFalse((self.dir / 'library.json').exists())
        self.assertIn('does not take part', self.run_cli('pending', account='lab', code=1))

    def test_switch_off(self):
        self.ready()
        s = self.publish('default', {'index.html': 'x'}, tell=False)
        self.hook('default', 'publish_files', {'files': [], 'title': 'x'}, self.live('default', s), CLAUDE_ARTIFACT_SYNC_OFF='1')
        self.assertFalse((self.dir / 'library.json').exists())

    def test_organization_accounts_need_a_yes(self):
        f = self.home / '.claude-acme/.claude.json'
        f.write_text(f.read_text().replace('claude_max', 'claude_enterprise'))
        self.assertIn('belongs to an organization', self.run_cli('setup', 'default', 'acme', code=1))
        self.assertFalse((self.home / '.claude/settings.json').exists())
        self.run_cli('setup', '--allow-organization', 'default', 'acme')

    def test_files_cannot_leave_the_library(self):
        self.ready()
        s = '0' * 8 + '-0000-4000-8000-000000000000'
        self.server[s] = {'files': {'a': b''}, 'title': 'T', 'key': 'KEYabcdefgh'}
        (self.tmp / 'evil').write_text('x')
        for path in ('../../../evil', '/tmp/evil', 'a/../../b'):
            self.hook('default', 'publish_files', {'title': 'T', 'files': [{'as': path, 'path': str(self.tmp / 'evil')}]}, self.live('default', s))
        self.assertEqual([p for p in (self.dir / 'files').rglob('*') if p.is_file()] if (self.dir / 'files').exists() else [], [])

    def test_everything_saved_is_private(self):
        self.ready()
        self.publish('default', {'index.html': 'x'})
        self.assertEqual(stat.S_IMODE(self.dir.stat().st_mode), 0o700)
        for f in ('library.json', 'config.json'):
            self.assertEqual(stat.S_IMODE((self.dir / f).stat().st_mode), 0o600)

    def test_a_broken_event_never_disturbs_the_session(self):
        self.ready()
        for text in ('', 'not json', '[]', '{"tool_name":5}', '{"tool_name":"mcp__claude-artifacts__publish_files","tool_response":[{"text":"{"}]}'):
            self.assertEqual(self.run_cli('hook', stdin=text), '')

    def test_session_start_message(self):
        self.ready()
        start = json.dumps({'hook_event_name': 'SessionStart', 'source': 'startup'})
        self.assertEqual(self.run_cli('hook', stdin=start, account='acme'), '')
        self.publish('default', {'index.html': 'x'})
        self.assertEqual(self.run_cli('hook', stdin=start), '')
        self.assertIn('1 artifact from your other accounts is not copied', json.loads(self.run_cli('hook', stdin=start, account='acme'))['systemMessage'])


class Chrome(Case):
    def ask(self, msg, raw=None):
        data = raw if raw is not None else json.dumps(msg).encode()
        p = subprocess.run([sys.executable, CLI, 'chrome-extension://abc/'], input=struct.pack('=I', len(data)) + data, capture_output=True, env=self.env)
        return json.loads(p.stdout[4:]) if p.stdout else None

    def test_answers(self):
        self.ready('default', 'acme')
        s = self.publish('default', {'index.html': 'x'})
        key = self.server[s]['key']
        self.assertEqual(self.ask({'type': 'find', 'key': key, 'org': ORG['default']}), {})
        self.assertEqual(self.ask({'type': 'find', 'key': key, 'org': ORG['acme']}), {'missing': True, 'deleted': False, 'from': 'default', 'account': 'acme'})
        self.sync('acme')
        to = self.server[next(iter(self.where('acme')))]['key']
        self.assertEqual(self.ask({'type': 'find', 'key': key, 'org': ORG['acme']}), {'to': to})
        self.assertEqual(self.ask({'type': 'find', 'key': s, 'org': ORG['acme']}), {'to': to})
        for bad in ({'key': key, 'org': ORG['lab']}, {'key': key}, {'key': '../../x', 'org': ORG['acme']}, {'key': 'unknown-key-1', 'org': ORG['acme']}, []):
            self.assertEqual(self.ask(bad), {})
        self.assertEqual(self.ask({'type': 'hello'})['accounts'], 2)
        self.assertEqual(self.ask(None, b'{'), {})
        self.assertIsNone(self.ask(None, b' ' * 5000))
        self.assertEqual(self.run_cli('link', self.link(s), 'acme').strip(), 'https://claude.ai/artifact/' + to)


class Setup(Case):
    def test_round_trip_leaves_other_settings_alone(self):
        s = self.home / '.claude/settings.json'
        mine = {'model': 'opus', 'hooks': {'PostToolUse': [{'matcher': 'Bash', 'hooks': [{'type': 'command', 'command': 'echo hi — é'}]}]}}
        s.write_text(json.dumps(mine))
        for n in ('acme', 'lab'):  # as claude-as sets profiles up
            os.symlink(s, self.home / f'.claude-{n}/settings.json')
        browser = self.home / ('Library/Application Support/Google/Chrome' if sys.platform == 'darwin' else '.config/google-chrome')
        browser.mkdir(parents=True)
        plan = self.run_cli('setup', '--dry-run', *ORG)
        self.assertIn(f'Would write hooks       {s}\n', plan)
        self.assertIn('Nothing was changed', plan)
        self.assertEqual(json.loads(s.read_text()), mine)
        self.run_cli('setup', *ORG)
        self.run_cli('setup', *ORG)
        got = json.loads(s.read_text())
        self.assertEqual((len(got['hooks']['PostToolUse']), len(got['hooks']['SessionStart']), got['model']), (2, 1, 'opus'))
        self.assertTrue((self.home / '.claude-acme/settings.json').is_symlink())
        self.assertIn('ok', self.run_cli('doctor'))
        m = json.loads(next((browser / 'NativeMessagingHosts').iterdir()).read_text())
        self.assertTrue(os.access(m['path'], os.X_OK))
        self.assertEqual(m['allowed_origins'], ['chrome-extension://picmncdjloaeiipgnfpempikabklhipj/', 'chrome-extension://icicpjhkfnpeaeelkjnbgkpgknccppec/'])
        # the hook command as written must work from a shell
        cmd = got['hooks']['SessionStart'][0]['hooks'][0]['command']
        self.assertEqual(subprocess.run(['/bin/sh', '-c', cmd], input='{}', text=True, env=self.env, capture_output=True).returncode, 0)
        self.run_cli('uninstall')
        self.assertEqual(json.loads(s.read_text()), mine)
        self.assertEqual(list((browser / 'NativeMessagingHosts').iterdir()), [])
        self.assertFalse((self.home / '.claude/skills/claude-artifact-sync').exists())

    def test_invalid_settings_stop_setup(self):
        (self.home / '.claude/settings.json').write_text('{oops')
        self.assertIn('Nothing was changed', self.run_cli('setup', *ORG, code=1))
        self.assertEqual((self.home / '.claude/settings.json').read_text(), '{oops')
        self.assertFalse((self.dir / 'config.json').exists())

    def test_needs_two_different_accounts(self):
        self.assertIn('at least two', self.run_cli('setup', 'default', code=1))
        self.assertIn('No signed-in account', self.run_cli('setup', 'default', 'nope', code=1))
        shutil.copy(self.home / '.claude-acme/.claude.json', self.home / '.claude-lab/.claude.json')
        self.assertIn('same Claude account', self.run_cli('setup', 'acme', 'lab', code=1))
        self.assertIn('Name the accounts', self.run_cli('setup', code=2))

    def test_claude_as_name(self):
        c = self.home / '.config/claude-as/config'
        c.parent.mkdir(parents=True)
        c.write_text('# x\ndefault_aliases = me mine\n')
        self.assertIn('me ', self.run_cli('accounts'))


if __name__ == '__main__':
    unittest.main()
