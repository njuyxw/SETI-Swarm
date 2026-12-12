"""Compare a specified linear track to parallel displaced tracks. Exploratory, no p-values."""
import argparse, json
from pathlib import Path
import numpy as np

def measure(path, hz, drift, origin, radius, pairs, step):
    with np.load(path,allow_pickle=False) as data:
        meta=json.loads(str(data['metadata']))
        power=data['power_'+str(hz)].astype(float)
        axis=data['hz_'+str(hz)]
        mask=data.get('mask_'+str(hz),np.zeros_like(power))
    if power.shape!=mask.shape or power.shape!=(meta['times'][1]-meta['times'][0],len(axis)):
        raise ValueError('Inconsistent cutout')
    power[(mask!=0)|~np.isfinite(power)]=np.nan
    times=(meta['tstart']-origin)*86400+(np.arange(*meta['times'])+.5)*meta['tsamp']
    predicted=hz+drift*times
    spacing=meta['foff']*1e6
    centers=np.rint((predicted-axis[0])/spacing).astype(int)
    if min(centers)-pairs*step-radius<0 or max(centers)+pairs*step+radius>=len(axis):
        raise ValueError('Track or controls outside cutout. Widen cutout or change control geometry.')
    # Keep a common time mask for all tracks, never substitute zeros.
    windows=np.array([power[np.arange(len(times))[:,None],
                  centers[:,None]+delta*step+np.arange(-radius,radius+1)].mean(axis=1)
                  for delta in range(-pairs,pairs+1)])
    good=np.isfinite(windows).all(axis=0)
    if not good.any():raise ValueError('No unmasked common integration')
    score=windows[:,good].mean(axis=1)
    test=score[pairs]
    controls=np.delete(score,pairs)
    baseline=np.median(controls)
    if baseline<=0:raise ValueError('Nonpositive background')
    return dict(source=meta['source'],url=meta['file'],start_mjd=meta['tstart'],times=meta['times'],
                integrations_used=int(good.sum()),integration_s=meta['tsamp'],channel_hz=abs(spacing),
                first_predicted_hz=float(predicted[0]),width_channels=2*radius+1,
                mean_power=float(test),control_median=float(baseline),ratio=float(test/baseline),
                controls_ge=int((controls>=test).sum()),controls=len(controls))
def main():
    c=argparse.ArgumentParser(description=__doc__)
    c.add_argument('cuts',type=Path,nargs='+',help='First file sets the reference epoch unless --mjd is set')
    c.add_argument('--hz',type=int,required=True)
    c.add_argument('--drift',type=float,default=0,help='Hz/s, frequency at reference scan start')
    c.add_argument('--mjd',type=float)
    c.add_argument('--radius',type=int,nargs='+',default=[2,5])
    c.add_argument('--pairs',type=int,default=10)
    c.add_argument('--step',type=int,default=32,help='Control separation in channels')
    a=c.parse_args()
    if a.step<=2*max(a.radius) or min(a.radius)<0 or a.pairs<1:c.error('Choose nonoverlapping comparison windows')
    with np.load(a.cuts[0],allow_pickle=False) as data:
        origin=a.mjd if a.mjd is not None else json.loads(str(data['metadata']))['tstart']
    for radius in a.radius:
        print(json.dumps(dict(hz=a.hz,drift_hz_s=a.drift,reference_mjd=origin,step_channels=a.step,
            measurements=[measure(p,a.hz,a.drift,origin,radius,a.pairs,a.step) for p in a.cuts])))
if __name__=='__main__':main()
