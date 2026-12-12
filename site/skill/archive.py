"""Query the BL public HDF5 file index. Never download observations here."""
import argparse, html, json, re, subprocess
from urllib.parse import urlencode
from pathlib import Path
def parse(page):
    for row in re.findall(r'<tr\b.*?</tr>',page,re.S|re.I):
        link=re.search(r'href="(https://bldata\.berkeley\.edu/[^"]+\.h5)"',row)
        if not link:continue
        cells=re.findall('<td[^>]*>(.*?)</td>',row,re.S|re.I)
        if len(cells)!=11:raise ValueError('Archive layout changed. Inspect manually.')
        utc,mjd,project,name,ra,dec,center,filetype,size,md5=[html.unescape(s.strip()) for s in cells[:10]]
        yield dict(utc=utc,mjd=float(mjd),project=project,target=name,ra_deg=float(ra),
                   dec_deg=float(dec),center_mhz=float(center),file_type=filetype,bytes=int(size),
                   md5=md5,url=html.unescape(link[1]))
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('target')
    p.add_argument('--project',choices=['GBT','Parkes','all'],default='all')
    p.add_argument('--html',type=Path,help='Read a previously saved search page')
    a=p.parse_args()
    url='https://breakthroughinitiatives.org/opendatasearch?'+urlencode(dict(project=a.project,file_type='HDF5',target=a.target,search='Search'))
    page=a.html.read_text() if a.html else subprocess.check_output(
        ['curl','-q','-fsS','--proto','=https','--max-time','100','--max-filesize','3000000',url]).decode()
    rows=list(parse(page))
    print(json.dumps(dict(query=url,local_copy=bool(a.html),files=rows,
        warning='One results page only. Verify pagination, actual pointings, spectral coverage and time in headers. No listed file does not imply no observations.')))
if __name__=='__main__':main()
