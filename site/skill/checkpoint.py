"""Local research ledger. Checks coverage and file consistency, never scientific validity."""
import argparse, json, hashlib, sys
from pathlib import Path

def sha(p):
    with p.open('rb') as f:
        h=hashlib.sha256()
        for b in iter(lambda:f.read(1<<20),b''):h.update(b)
    return h.hexdigest()

def units(trace):
    data=json.loads(trace.read_text())
    ids=[t['event']['id'] for t in data['traces']]
    if len(set(ids))!=len(ids) or len(ids)!=data['n_selected']:raise ValueError('Trace count mismatch')
    return ids

def local(base,name):
    path=(base/name).resolve()
    if not path.is_relative_to(base) or not path.is_file() or path.stat().st_size==0:
        raise ValueError('Missing, empty or non-local artifact: '+name)
    return path

def check(doc,base):
    def filled(s):return isinstance(s,str) and bool(s.strip())
    issues=[]
    if doc['trace']:
        path=local(base,doc['trace'])
        if doc['trace_sha256']!=sha(path) or set(units(path))!=set(doc['branches']):
            raise ValueError('Trace changed or missing branch')
    if not doc['branches']:issues.append('请定义研究单元')
    for key in ('question','prediction','alternative','sampling','limitations','decision'):
        if not filled(doc.get(key)):issues.append('补充 '+key)
    passed=set()
    for kind,item in doc['tests'].items():
        if not all(filled(item.get(k)) for k in ('method','result','artifact','sha256')):continue
        if sha(local(base,item['artifact']))!=item['sha256']:raise ValueError('Evidence changed: '+kind)
        passed.add(kind)
    for k in ('control','sensitivity','measurement'):
        if k not in passed:issues.append('缺少可复算的 '+k)
    if 'measurement' not in passed and 'fallback' not in passed:
        issues.append('实测受阻，执行能区分解释的替代检验')
    for name,b in doc['branches'].items():
        if b['status'] not in ('bounded','rejected','replicated') or not filled(b['reason']) or b['test'] not in passed:
            issues.append(name+' 仍需跟进')
    if not filled(doc['next']) and issues:issues.append('写入可执行的 next')
    if not issues:return {'state':'ready_for_review','notice':'仅完整性检查，科学结论需复核'}
    paused=all(filled(doc[k]) for k in ('blocker','next')) and ('fallback' in passed or 'measurement' in passed or filled(doc['budget_used']))
    return {'state':'paused' if paused else 'continue','next':doc.get('next'),'open_count':len(issues),'open':issues[:30]}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('action',choices=['init','check','hash'])
    p.add_argument('path',type=Path)
    p.add_argument('--trace',help='trace JSON path relative to ledger directory')
    p.add_argument('--unit',action='append',help='Alternative to trace: named independent unit or stratum')
    a=p.parse_args()
    base=a.path.resolve().parent
    if a.action=='hash':print(sha(a.path));return
    if a.action=='init':
        if bool(a.trace)==bool(a.unit):p.error('Choose either --trace or one or more --unit')
        path=local(base,a.trace) if a.trace else None
        ids=units(path) if path else a.unit
        if not ids or not all(s.strip() for s in ids) or len(set(ids))!=len(ids):p.error('No units or duplicate unit')
        doc=dict(version=1,question='',prediction='',alternative='',sampling='',
                 trace=a.trace,trace_sha256=sha(path) if path else None,
                 tests={k:dict(method='',result='',artifact='',sha256='') for k in
                        ('control','sensitivity','measurement','fallback')},
                 branches={s:dict(status='open',reason='',test='') for s in ids},
                 limitations='',decision='',blocker='',budget_used='',next='')
        with a.path.open('x') as f:json.dump(doc,f,ensure_ascii=False,indent=2)
    else:
        status=check(json.loads(a.path.read_text()),base)
        print(json.dumps(status,ensure_ascii=False,indent=2))
        if status['state']!='ready_for_review':sys.exit(2)
if __name__=='__main__':main()
