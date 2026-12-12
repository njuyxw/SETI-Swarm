"""Member-level BL follow-up. Counts describe selected events, never exposure or detection probabilities."""
import argparse, bisect, csv, io, json, re, statistics
from decimal import Decimal
from pathlib import Path
import evidence

def read_table(path, band):
    raw = path.read_bytes()
    meta = evidence.SOURCES[band]
    if evidence.digest(raw).hex() != meta['sha']:
        raise ValueError('CSV checksum mismatch for band '+band)
    for row in csv.DictReader(io.StringIO(raw.decode())):
        day = int(re.search(r'_guppi_(\d{5})_', row['FileID'])[1])
        cols = [row[k].strip('[]').split() for k in ['Freqs','DriftRates','SNR']]
        if any(len(col) != int(row['Nevent']) for col in cols):
            raise ValueError('Array length mismatch at '+row[''])
        for i,(freq, drift, snr) in enumerate(zip(*cols)):
            yield dict(id=f"{band}:{row['']}:{i}", source=row['Source'], file=row['FileID'],
                       mjd_day=day, hz=round(Decimal(freq)*1000000),
                       drift_hz_s=float(drift), snr=float(snr))

def trace(events, chosen, widths, offsets):
    ordered = sorted(events, key=lambda e:e['hz'])
    freqs = [e['hz'] for e in ordered]
    def eligible(a,b):
        return a['source']!=b['source'] and a['mjd_day']!=b['mjd_day']
    for a in chosen:
        center = a['hz']
        pos = bisect.bisect_left(freqs,center)
        left = next((ordered[i] for i in range(pos-1,-1,-1) if eligible(a,ordered[i])),None)
        right = next((ordered[i] for i in range(pos,len(ordered)) if eligible(a,ordered[i])),None)
        nearest = min((b for b in (left,right) if b),key=lambda b:abs(center-b['hz']),default=None)
        windows = []
        for w in widths:
            def compare(c):
                lo,hi = bisect.bisect_left(freqs,c-w),bisect.bisect_right(freqs,c+w)
                return [b for b in ordered[lo:hi] if eligible(a,b)]
            sample = compare(center)
            counts = [len({b['mjd_day'] for b in compare(center+o)}) for o in offsets]
            windows.append(dict(half_width_hz=w, members=[b['id'] for b in sample],
                                other_days=len({b['mjd_day'] for b in sample}),
                                same_drift_sign_days=len({b['mjd_day'] for b in sample
                                    if b['drift_hz_s']*a['drift_hz_s']>0}),
                                control_days=counts,control_median=statistics.median(counts),
                                outside_catalog_span=center+min(offsets)-w<freqs[0] or center+max(offsets)+w>freqs[-1]))
        yield dict(event=a, nearest=nearest, delta_hz=nearest['hz']-center if nearest else None, windows=windows)

def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('mode',choices=['expand','trace'])
    cli.add_argument('--band',choices=['L','S','P'],required=True)
    cli.add_argument('--csv',type=Path,required=True)
    cli.add_argument('--source',action='append',help='Repeat for a sample, omit for all')
    cli.add_argument('--widths',nargs='+',type=int,default=[100,1000,10000])
    cli.add_argument('--step',type=int,default=25000,help='spacing between shifted controls, Hz')
    cli.add_argument('--pairs',type=int,default=10,help='number of symmetric control pairs')
    a=cli.parse_args()
    if not 1<=a.pairs<=1000 or min(a.widths)<=0 or a.step<=2*max(a.widths):
        cli.error('Choose positive half-widths, step > twice max width and 1..1000 pairs')
    events=list(read_table(a.csv,a.band))
    if set(a.source or [])-{r['source'] for r in events}:cli.error('Unknown Source')
    chosen=[r for r in events if not a.source or r['source'] in a.source]
    if a.mode=='expand':
        for row in chosen: print(json.dumps(row))
        return
    offsets=[i*a.step for i in range(-a.pairs,a.pairs+1) if i]
    print(json.dumps(dict(sha256=evidence.SOURCES[a.band]['sha'],band=a.band,
        n_catalog=len(events),n_selected=len(chosen),offsets_hz=offsets,
        exclusion='same Source OR same MJD day; different names may be aliases',
        caution='Selected events only. Check exposure, aliases and band edges. No significance or classification.',
        traces=list(trace(events,chosen,a.widths,offsets))),separators=(',',':')))
if __name__=='__main__':main()
