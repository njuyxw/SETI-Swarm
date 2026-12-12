"""Read a small time-frequency cutout directly from one public BL HDF5 file."""
import argparse, hashlib, io, json, re, subprocess, tempfile
from pathlib import Path
import h5py, numpy as np
try:
    import hdf5plugin
except ImportError:
    pass

class Ranges(io.RawIOBase):
    def __init__(self,url,budget,cache):
        if not re.fullmatch(r'https://bldata\.berkeley\.edu/[a-zA-Z0-9_./+-]+\.h5',url):
            raise ValueError('Only direct HTTPS bldata.berkeley.edu HDF5 URLs accepted')
        self.url=url
        self.pos=self.size=self.used=0
        self.etag=None
        self.budget=budget
        self.parts={}
        self.log=[]
        self.cache=cache
        if self.block(0,32768)[:8]!=b'\x89HDF\r\n\x1a\n':
            raise ValueError('Missing HDF5 file signature')
    def block(self,start,n):
        key=hashlib.sha256(f'{self.url} {self.etag} {start} {n}'.encode()).hexdigest()
        path=self.cache/key if self.cache and self.etag else None
        if n>393216 and not (path and path.is_file()):
            return b''.join(self.block(start+x,min(n-x,393216)) for x in range(0,n,393216))
        if path and path.is_file():
            data=path.read_bytes()
            if len(data)!=n:raise ValueError('Cache length mismatch')
        else:
            if self.used+n>self.budget:raise OSError(f'Byte budget exceeded: {self.used} + {n} > {self.budget}')
            self.used+=n
            with tempfile.NamedTemporaryFile() as hf:
                cmd=['curl','-q','-fsS','--proto','=https','--max-time','180','--max-filesize',str(n),
                     '--range',f'{start}-{start+n-1}','--dump-header',hf.name,self.url]
                data=subprocess.check_output(cmd)
                header=hf.read().decode('latin1')
            hdr=re.search(r'(?im)^Content-Range: bytes (\d+)-(\d+)/(\d+)\s*$',header)
            tag=re.search(r'(?im)^ETag: (.+)$',header)
            if not hdr or not tag or not re.search(r'(?m)^HTTP/\S+ 206\b',header):
                raise OSError('Need HTTP 206, Content-Range and ETag')
            a,b,size=map(int,hdr.groups())
            etag=tag[1].strip()
            if (a,b,len(data))!=(start,start+n-1,n) or (self.size and (self.size,self.etag)!=(size,etag)):
                raise OSError('Wrong range or file changed')
            self.size,self.etag=size,etag
            if path:
                path.parent.mkdir(parents=True, exist_ok=True)
                with tempfile.NamedTemporaryFile(dir=path.parent,delete=False) as temp:
                    temp.write(data)
                Path(temp.name).replace(path)
        self.parts[start]=data
        self.log.append([start,n,hashlib.sha256(data).hexdigest()])
        return data
    def seekable(self):return True
    def readable(self):return True
    def tell(self):return self.pos
    def seek(self,offset,whence=0):
        self.pos=(0,self.pos,self.size)[whence]+offset
        if self.pos<0:raise OSError('Negative offset')
        return self.pos
    def readinto(self,buf):
        pos,n=self.pos,min(len(buf),self.size-self.pos)
        if n<=0:return 0
        for off,chunk in self.parts.items():
            if off<=pos and pos+n<=off+len(chunk):
                buf[:n]=chunk[pos-off:pos-off+n]
                break
        else:
            buf[:n]=self.block(pos,n)
        self.pos+=n
        return n

def main():
    c=argparse.ArgumentParser(description=__doc__)
    c.add_argument('file',help='BL HTTPS URL or local HDF5 path')
    c.add_argument('--hz',type=int,nargs='+',help='Requested centers in Hz. Omit for header only.')
    c.add_argument('--radius',type=int,default=512,help='Channels either side of each center')
    c.add_argument('--times',type=int,nargs=2,metavar=('START','STOP'),help='Integration index interval [START,STOP)')
    c.add_argument('--mib',type=int,default=8,help='Hard limit per invocation for HTTP body requests, MiB')
    c.add_argument('--cache',type=Path,help='Optional private directory for range reuse')
    c.add_argument('--out',type=Path,help='New .npz file required for cutouts')
    a=c.parse_args()
    if a.hz and (not a.out or a.out.exists() or not 1<=a.radius<=65536):c.error('Choose a new --out and radius 1..65536')
    r=Ranges(a.file,a.mib*1048576,a.cache) if '://' in a.file else None
    with h5py.File(r or a.file,'r') as h:
        d=h['data']
        if len(d.shape)!=3 or d.shape[1]!=1:raise ValueError('Expected [time, 1, frequency]')
        vals={k:float(d.attrs[k]) for k in ('fch1','foff','tsamp','tstart','src_raj','src_dej')}
        src=d.attrs['source_name']
        meta=dict(file=a.file,source=src.decode() if isinstance(src,bytes) else str(src),
                  shape=d.shape,chunks=d.chunks,dtype=str(d.dtype),**vals)
        t0,t1=a.times or (0,d.shape[0])
        if not 0<=t0<t1<=d.shape[0]:c.error('Invalid time range')
        meta['times']=[t0,t1]
        cuts={}
        for hz in a.hz or []:
            i=round((hz/1e6-vals['fch1'])/vals['foff'])
            lo,hi=i-a.radius,i+a.radius+1
            if lo<0 or hi>d.shape[2]:raise ValueError('Cutout outside frequency coverage')
            if (t1-t0)*(hi-lo)*d.dtype.itemsize>64*1048576:raise ValueError('Reduce radius')
            cuts['power_'+str(hz)]=d[t0:t1,0,lo:hi]
            cuts['hz_'+str(hz)]=(vals['fch1']+np.arange(lo,hi)*vals['foff'])*1e6
            if 'mask' in h:cuts['mask_'+str(hz)]=h['mask'][t0:t1,0,lo:hi]
    if r:meta.update(size=r.size,etag=r.etag,network_bytes=r.used,ranges_sha256=r.log)
    if cuts:
        with a.out.open('xb') as f:np.savez_compressed(f,metadata=json.dumps(meta),**cuts)
        meta['npz_sha256']=hashlib.sha256(a.out.read_bytes()).hexdigest()
    print(json.dumps(meta))
if __name__=='__main__':main()
