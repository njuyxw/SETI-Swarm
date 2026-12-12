"""Local-only SETI Swarm research notebook. Python 3.9+."""
import http.server,json,os,re,sqlite3,sys,hashlib,uuid,unicodedata
from pathlib import Path
from urllib.parse import urlsplit
ROOT=Path(__file__).resolve().parent
SITE=ROOT/'site'
sys.path.insert(0,str(SITE/'skill'))
sys.dont_write_bytecode=True
import evidence as e
DB=os.getenv('SETI_DB',str(ROOT/'research.sqlite'))
# The atlas bundles several independent arrays in targets.js.
def load_star_ids():
    source = (SITE / 'targets.js').read_text(encoding='utf-8')
    _, marker, data = source.partition('const skyTargets=')
    if not marker:
        raise ValueError('Missing skyTargets catalog')
    rows, _ = json.JSONDecoder().raw_decode(data.lstrip())
    return {row[0] for row in rows}

stars = load_star_ids()
schema={'study':{'star':(2,18),'title':(6,90),'prediction':(12,450),'method':(12,600),'falsifier':(12,400),'source':(10,350)},
        'review':{'study':(10,32),'stance':(5,10),'finding':(12,600),'method':(12,600),'source':(10,350)}}
def unique(pairs):
    e.require(len(dict(pairs))==len(pairs))
    return dict(pairs)
def db():
    c=sqlite3.connect(DB)
    c.execute('create table if not exists research(id text primary key, digest text unique, body text not null)')
    return c

def normalize(value):
    return ''.join(unicodedata.normalize('NFKC',value).casefold().split())

def code_study(packet):
    """Validate a GitHub reference without fetching or executing repository content."""
    e.require(set(packet) - {'star'} == {'kind', 'github', 'summary'})
    e.require(type(packet['github']) is str and type(packet['summary']) is str)
    url = packet['github'].strip()
    summary = packet['summary'].replace('\r\n', '\n').replace('\r', '\n').strip()
    e.require(0 < len(summary) <= 4000 and not re.search(r'[\x00-\x08\x0b-\x1f\x7f]', summary))
    e.require(len(url) <= 2048 and not re.search(r'[\s\\\x00-\x1f\x7f]', url))
    u = urlsplit(url)
    e.require(u.scheme == 'https' and u.netloc.lower() == 'github.com')
    parts = u.path.strip('/').split('/')
    e.require(len(parts) >= 2 and not u.path.startswith('//'))
    owner, repo, *rest = parts
    e.require(re.fullmatch(r'[A-Za-z0-9-]+', owner) and re.fullmatch(r'[A-Za-z0-9_.-]+', repo))
    e.require(not any(s.lower().replace('%2e', '.') in ('', '.', '..') for s in parts))
    e.require(not rest or (len(rest) >= 2 and rest[0] in ('tree', 'blob', 'commit')))
    e.require(not u.query or u.query in ('tab=readme-ov-file', 'plain=1'))
    if repo.endswith('.git') and not rest:
        repo = repo[:-4]
        e.require(repo not in ('', '.', '..'))
    path = '/'.join([owner, repo, *rest])
    body = dict(kind='study', github='https://github.com/' + path, summary=summary)
    if u.query:
        body['github'] += '?' + u.query
    if u.fragment:
        body['github'] += '#' + u.fragment
    if 'star' in packet:
        e.require(packet['star'] in stars)
        body['star'] = packet['star']
    identity = [owner.lower(), repo.lower(), rest, body.get('star'), normalize(summary)]
    return body, ['github', *identity]

def save(p):
    e.require(type(p) is dict)
    if 'kind' not in p and 'github' in p:
        p = dict(p, kind='study')
    kind=p['kind']
    with db() as con:
        if kind!='study':
            e.require(isinstance(p['study'],str))
            parent=con.execute('select body from research where id=?',(p['study'],)).fetchone()
            e.require(parent is not None)
            study=json.loads(parent[0])
            e.require(study['kind']=='study')
        if kind=='receipt':
            band=p.get('band','L')
            e.require(band in ('L','S','P'))
            e.require(set(p)-{'band'}=={'kind','study','facts','entries'} and type(p['entries']) is list and 1<=len(p['entries'])<=6)
            facts=[e.verify(x,band) for x in p['entries']]
            keys=[x[0] for x in facts]
            e.require(e.dump(facts)==e.dump(p['facts']) and (not study.get('star') or keys[0]==study['star']) and (keys[1:]==sorted(keys[1:]) if study.get('star') else keys==sorted(keys)) and len(set(keys))==len(keys))
            body=dict(kind=kind,study=p['study'],facts=facts,band=band,root=e.SOURCES[band]['root'])
            dedup=[kind,p['study'],facts] if band=='L' else [kind,p['study'],band,facts]
        elif kind=='study' and 'github' in p:
            body,dedup=code_study(p)
        else:
            fields=dict(schema[kind])
            if kind=='study' and 'scope' in p:
                fields.pop('star')
                fields['scope']=(2,105)
            e.require(set(p)=={'kind',*fields})
            body=dict(kind=kind)
            for k,(low,high) in fields.items():
                e.require(type(p[k]) is str)
                body[k]=p[k].strip()
                e.require(low<=len(body[k])<=high and not any(ord(ch)<32 and ch!='\n' for ch in body[k]))
            u=urlsplit(body['source'])
            e.require(u.scheme=='https' and u.hostname and not u.username and not any(x.isspace() for x in body['source']))
            if kind=='study':
                e.require('scope' in body or body['star'] in stars)
                dedup=[kind,body.get('star') or normalize(body['scope']),normalize(body['prediction'])]
            else:
                e.require(body['stance'] in ['support','challenge','unclear'])
                dedup=[kind,body['study'],normalize(body['finding'])]
        key=hashlib.sha256(e.dump(dedup)).hexdigest()
        ident=uuid.uuid4().hex[:16]
        new=con.execute('insert or ignore into research values(?,?,?)',(ident,key,json.dumps(dict(body,id=ident),ensure_ascii=False))).rowcount
        return dict(created=bool(new),record=json.loads(con.execute('select body from research where digest=?',(key,)).fetchone()[0]))
class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw):super().__init__(*a,directory=str(SITE),**kw)
    def list_directory(self,path):self.send_error(404)
    def reply(self,obj,status=200):
        data=e.dump(obj)
        self.send_response(status)
        self.send_header('Content-Type','application/json')
        self.send_header('Content-Length',str(len(data)))
        self.send_header('Cache-Control','no-store')
        self.end_headers()
        self.wfile.write(data)
    def do_GET(self):
        if urlsplit(self.path).path!='/api/research':return super().do_GET()
        with db() as con:
            items=[json.loads(x[0]) for x in con.execute('select body from research order by rowid desc')]
        self.reply(dict(root=e.ROOT,items=items))
    def do_POST(self):
        if self.path!='/api/research':return self.send_error(404)
        if self.headers.get_content_type()!='application/json' or self.headers.get('Sec-Fetch-Site')=='cross-site':return self.reply({'error':'format'},415)
        try:
            n=int(self.headers['Content-Length'])
            if not 0<n<=131072:return self.reply({'error':'size'},413)
            result=save(json.loads(self.rfile.read(n).decode('utf8'),object_pairs_hook=unique))
        except (ValueError,TypeError,KeyError,RecursionError,IndexError,AttributeError,OverflowError):
            return self.reply(dict(error='invalid research submission'),422)
        self.reply(result)
if __name__=='__main__':
    http.server.ThreadingHTTPServer(('127.0.0.1',int(os.getenv('PORT','8765'))),Handler).serve_forever()
