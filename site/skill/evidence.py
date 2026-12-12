"""SETI Swarm v3: verify whole-target projections and derive compact catalog facts."""
import csv,hashlib,io,json
from decimal import Decimal
from pathlib import Path
SOURCES=json.loads(Path(__file__).with_name("sources.json").read_text())
ROOT=SOURCES['L'].get('root')
def require(ok):
    if not ok: raise ValueError('invalid projection or proof')
def dump(x):return json.dumps(x,separators=(',',':')).encode('ascii')
def digest(b):return hashlib.sha256(b).digest()
def leaf(idx,target,rows):return digest(b'\0'+dump([idx,target,rows]))
def parent(a,b):return digest(b'\1'+a+b)
def index(raw,band="L"):
    meta=SOURCES[band]
    require(digest(raw).hex()==meta['sha'])
    groups={}
    for r in csv.DictReader(io.StringIO(raw.decode('utf8'))):
        f=round(Decimal(r['FreqMid'])*1000000)
        d=round(abs(Decimal(r['DriftRateMax']))*1000000)
        groups.setdefault(r['Source'],[]).append([int(r['']),r['FileID'],int(r['Nevent']),f,d])
    ids=sorted(groups)
    require(len(ids)==meta['sources'] and sum(map(len,groups.values()))==meta['rows'])
    levels=[[leaf(i,k,groups[k]) for i,k in enumerate(ids)]+[digest(b'\2')]*((1<<meta['depth'])-len(ids))]
    while len(levels[-1])>1:
        a=levels[-1]
        levels.append([parent(a[i],a[i+1]) for i in range(0,len(a),2)])
    return ids,groups,levels
def prove(tree,source):
    ids,groups,levels=tree
    i=ids.index(source)
    return [source,i,groups[source],[a[(i>>k)^1].hex() for k,a in enumerate(levels[:-1])]]
def summary(rows):
    f=[r[3] for r in rows]
    d=sorted(r[4] for r in rows)
    return [len(rows),len(set(r[1] for r in rows)),sum(r[2] for r in rows),min(f),max(f),d[(len(d)-1)//2]+d[len(d)//2]]
def verify(entry,band="L"):
    meta=SOURCES[band]
    require(type(entry) is list and len(entry)==4)
    name,i,rows,proof=entry
    require(type(name) is str and type(i) is int and 0<=i<meta['sources'] and type(rows) is list and 1<=len(rows)<=100)
    require(type(proof) is list and len(proof)==meta['depth'])
    h=leaf(i,name,rows)
    for k,s in enumerate(proof):
        require(type(s) is str and len(s)==64 and bytes.fromhex(s).hex()==s)
        side=bytes.fromhex(s)
        h=parent(side,h) if (i>>k)&1 else parent(h,side)
    require(h.hex()==meta['root'])
    return [name,summary(rows)]
