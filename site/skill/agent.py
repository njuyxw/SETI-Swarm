"""Discover data, fetch a table, inspect its full sample, or build a catalog receipt."""
import argparse,csv,io,json,subprocess,sys
from pathlib import Path
import evidence as e
def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('mode',choices=['sources','fetch','profile','inspect','receipt'])
    cli.add_argument('stars',nargs='*',help='Optional original Source values, preserving suffixes.')
    cli.add_argument('--band',choices=['L','S','P'])
    cli.add_argument('--csv',type=Path)
    cli.add_argument('--out',type=Path)
    cli.add_argument('--study',help='Research ID for a receipt')
    cli.add_argument('--primary',help='Only for an explicitly star-specific study')
    a=cli.parse_args()
    if a.mode=='sources':
        print(json.dumps(e.SOURCES,ensure_ascii=False,indent=2));return
    if not a.band:cli.error('Choose a table with --band L, S or P. Run sources for the inventory.')
    meta=e.SOURCES[a.band]
    ids=a.stars
    if a.mode=='receipt':
        if not a.study or not 1<=len(ids)<=6 or len(set(ids))!=len(ids):cli.error('A receipt needs --study and 1 to 6 distinct Source values.')
        if a.primary and a.primary not in ids:cli.error('Include --primary among the selected Source values.')
    if a.mode=='fetch' and not a.out:cli.error('Specify a new path via --out.')
    raw=a.csv.read_bytes() if a.csv else subprocess.check_output(['curl','-q','-fsS','--proto','=https','--max-time','120','--max-filesize',str(meta['bytes']),meta['url']])
    e.require(e.digest(raw).hex()==meta['sha'])
    if a.mode=='fetch':
        with a.out.open('xb') as f:f.write(raw)
        print(meta['sha'],a.out);return
    tree=e.index(raw,a.band)
    e.require(tree[2][-1][0].hex()==meta['root'])
    if any(s not in tree[1] for s in ids):cli.error('Unknown Source for this table. Check profile.')
    if a.mode=='profile':
        print(json.dumps(dict(metadata=meta,groups_per_source={s:len(v) for s,v in tree[1].items()})));return
    if a.mode=='inspect':
        rows=csv.DictReader(io.StringIO(raw.decode()))
        for r in rows:
            if not ids or r['Source'] in ids:print(json.dumps(r))
        return
    ids=([a.primary] if a.primary else [])+sorted(s for s in ids if s!=a.primary)
    entries=[e.prove(tree,s) for s in ids]
    facts=[e.verify(x,a.band) for x in entries]
    print(e.dump(dict(kind='receipt',study=a.study,band=a.band,entries=entries,facts=facts)).decode())
if __name__=='__main__':main()
