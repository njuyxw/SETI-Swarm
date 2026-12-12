"""Generate the public GitHub Pages artifact from trusted files and open issues."""
import json
import os
import re
import shutil
import tempfile
from pathlib import Path
from urllib.request import Request, urlopen

import build
import server

REPO = 'njuyxw/SETI-Swarm'
OUT = build.ROOT / 'dist' / 'pages'
ISSUE = re.compile(
    r'### GitHub\s*\n([^\n]+)\n+'
    r'(?:### Target\s*\n([A-Za-z0-9.]+)\n+)?'
    r'### Summary\s*\n(.+)', re.DOTALL)
INVALID = (ValueError, KeyError, TypeError, OverflowError, RecursionError, IndexError, AttributeError)


def get_all(path):
    headers = {'User-Agent': 'SETI-Swarm-index', 'Accept': 'application/vnd.github+json'}
    if os.environ.get('GITHUB_TOKEN'):
        headers['Authorization'] = 'Bearer ' + os.environ['GITHUB_TOKEN']
    page = 1
    while True:
        url = f'https://api.github.com/repos/{REPO}/{path}?per_page=100&page={page}'
        with urlopen(Request(url, headers=headers), timeout=30) as response:
            data = json.load(response)
        if not isinstance(data, list):
            raise ValueError('Missing issue data')
        yield from data
        if len(data) < 100:
            return
        page += 1


def records(issues, comments):
    # Reuse the local server's schema checks and Merkle verification in an empty DB.
    # No paths or network requests are taken from issue text.
    items = []
    for issue in issues:
        labels = {label['name'].lower() for label in issue['labels']}
        if ('pull_request' in issue or issue['state'] != 'open' or
                labels & {'hidden', 'spam', 'duplicate', 'invalid'}):
            continue
        match = ISSUE.fullmatch((issue['body'] or '').replace('\r\n', '\n').strip())
        if not match:
            continue
        github, star, summary = match.groups()
        packet = dict(kind='study', github=github, summary=summary)
        if star:
            packet['star'] = star
        try:
            saved = server.save(packet)
        except INVALID:
            continue
        if not saved['created']:
            continue
        row = saved['record']
        local_id = row['id']
        number = int(issue['number'])
        row.update(id=f'github-issue-{number}', issue=number, author=issue['user']['login'])
        row['labels'] = sorted(labels & {'submitted','reproduced','challenged','featured','inconclusive'})
        items.append(row)
        if not issue['comments']:
            continue
        for comment in comments(number):
            raw = (comment['body'] or '').strip()
            if not raw.startswith('```json') or not raw.endswith('```'):
                continue
            try:
                p = json.loads(raw[7:-3], object_pairs_hook=server.unique)
                if p['kind'] not in ('review','receipt') or p['study'] != row['id']:
                    continue
                saved = server.save(dict(p, study=local_id))
                if saved['created']:
                    item = saved['record']
                    item.update(id=f"github-comment-{int(comment['id'])}", study=row['id'],
                                author=comment['user']['login'])
                    items.append(item)
            except INVALID:
                continue
    return items


def index(issues, comments):
    original = server.DB
    with tempfile.TemporaryDirectory() as directory:
        try:
            server.DB = str(Path(directory) / 'index.sqlite')
            return records(issues, comments)
        finally:
            server.DB = original


def main():
    items = index(get_all('issues'), lambda n: get_all(f'issues/{n}/comments'))
    build.build()
    # Use a fresh directory and an explicit allow-list. No user DB, caches or research files.
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir(parents=True)
    for name in ('style.css','app.js','catalog.js','i18n.js','map.js','targets.js','logo.svg',build.SKILL):
        shutil.copyfile(build.SITE / name, OUT / name)
    (OUT / 'skill').mkdir()
    shutil.copyfile(build.SITE / 'skill/evidence.py', OUT / 'skill/evidence.py')
    html = (build.SITE / 'index.html').read_text(encoding='utf8')
    (OUT / 'index.html').write_text(html.replace('<head>', '<head>\n<meta name="swarm-host" content="github">', 1), encoding='utf8')
    (OUT / 'research.json').write_bytes(server.e.dump({'root':server.e.ROOT, 'items':items}))
    (OUT / '.nojekyll').touch()
    print(f'{len(items)} indexed records in {OUT}')


if __name__ == '__main__':
    main()
