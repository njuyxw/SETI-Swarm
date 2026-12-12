;(()=>{
 const cons=Object.fromEntries('And仙女 Aql天鹰 Aqr宝瓶 Ari白羊 Aur御夫 Boo牧夫 CMa大犬 CMi小犬 CVn猎犬 Cam鹿豹 Cap摩羯 Cas仙后 Cep仙王 Cet鲸鱼 Cnc巨蟹 Com后发 CrB北冕 Crt巨爵 Crv乌鸦 Cyg天鹅 Del海豚 Dra天龙 Equ小马 Eri波江 Gem双子 Her武仙 Hya长蛇 LMi小狮 Lac蝎虎 Leo狮子 Lep天兔 Lib天秤 Lyn天猫 Lyr天琴 Mon麒麟 Oph蛇夫 Ori猎户 Peg飞马 Per英仙 Psc双鱼 Pup船尾 Sco天蝎 Sct盾牌 Ser巨蛇 Sex六分仪 Sge天箭 Sgr人马 Tau金牛 Tri三角 UMa大熊 UMi小熊 Vir室女 Vul狐狸'.split(' ').map(s=>[s.slice(0,3),s.slice(3)+'座']))
 const names={GJ699:'巴纳德星',GJ244:'天狼星',GJ280:'南河三',GJ768:'河鼓二',HIP69673:'大角星',HIP21421:'毕宿五',HIP36850:'北河二',HIP57632:'五帝座一',HIP54061:'天枢',HIP53910:'天璇',HIP58001:'天玑',HIP59774:'天权',HIP62956:'玉衡',HIP65378:'开阳',HIP67301:'摇光'}
 const all=skyTargets.map(([id,h,d,dist,con,spec,n,proper,alias,ref],i)=>({mag:atlasMagnitude[i],
 id,h,d,dist,con:cons[con],spec,n,proper:names[id]||proper,alias,ref,english:proper,name:id.replace(/^(HIP|GJ)/,'$1 '),jobs:[]
 })).sort((a,b)=>a.id.localeCompare(b.id,'en',{numeric:true}))
 const find=id=>all.find(t=>t.id===id), c=$('#atlas'),g=c.getContext('2d'),hint=$('#hint'),input=$('#lookup'),options=$('#choices')
 let saved=new Set()
 try{saved=new Set(JSON.parse(localStorage.getItem('seti-stars-v1')||'[]'))}catch{}
 let selected=null, mode='all', shown=all,zoom=1, H=0,W=0, cx=168,cy=34, plotted=[],tags=[],hover=null
 const mod=x=>(x%360+360)%360,clamp=(x,a,b)=>Math.max(a,Math.min(x,b))

 const fmt=x=>x>=0?'+'+x.toFixed(3)+'°':x.toFixed(3)+'°'
 function time(h){return new Date(Math.round(h*3600)*1000).toISOString().slice(11,19)}
 window.starIndex=all
 window.currentStar=()=>selected
 function updateStudies(){
  for(const t of all)t.jobs=studies().filter(x=>x.star===t.id)
  setMode(mode)
 }
 function panel(){
  if(!selected){
   $('#target').innerHTML='<em>GREEN BANK　/　L BAND</em><h3>选择观测方向</h3><p class="maptext">点选亮点或搜索恒星编号，查看坐标、距离和观测记录。</p><p class="maptext">也可以让 Agent 自主选择数据。</p><button id="doJob" class="primary">'+icon('terminal')+'不限目标探索</button><button class="link" id="newStar">查看全部数据源 ↗</button>'
   $('#doJob').onclick=()=>guide();$('#newStar').onclick=()=>{if($('#map').classList.contains('expanded'))expandMap();$('#data').scrollIntoView()};return
  }
  const t=selected, fav=saved.has(t.id)
  const detail=(k,v)=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>'
  $('#target').innerHTML='<div class="targetTop"><button id="clearStar" title="取消选择" aria-label="取消选择">' +icon('x')+ '</button><div class="switcher"><button id="prevStar" aria-label="上一颗">'+icon('right')+'</button><button id="nextStar" aria-label="下一颗">'+icon('right')+'</button><button id="saveStar" aria-label="'+(fav?'取消收藏':'收藏恒星')+'" aria-pressed="'+fav+'">'+(fav?'★':'☆')+'</button></div></div>'+
   '<h3 aria-live="polite">'+t.name+'</h3><div class="subtitle">'+[t.proper,t.con,t.spec].filter(Boolean).join(' · ')+'</div>'+
   (t.alias||t.ref?'<p class="muted">'+(t.alias?'关联编号 '+t.alias+'　':'')+(t.ref?'按 '+t.ref+' 分量定位':'')+'</p>':'')+
   '<dl>'+detail('赤经 RA',time(t.h))+detail('赤纬 Dec',fmt(t.d))+detail('距离',t.dist?'约 '+t.dist+' 光年':'暂无数据')+detail('L 波段目录',t.n+' 行')+'</dl>'+
   '<div class="targetLine"><span>研究档案</span><span>'+t.jobs.length+' 项假设 · '+t.jobs.reduce((n,j)=>n+facts(j).length,0)+' 份证据</span></div>'+
   (t.jobs.length?'<div class="mapTasks">'+t.jobs.map(j=>'<button data-study="'+j.id+'">'+esc(j.title.slice(0,24))+icon('upRight')+'</button>').join('')+'</div>':'<p class="muted">尚未登记假设。可从公开观测、已有文献或其他科学档案开始。</p>')+
   '<button class="primary" id="doJob">'+icon('terminal')+'限定此目标探索</button><button class="link" id="newStar">为这颗星提出假设 ＋</button>'
  $('#clearStar').onclick=clearSelection
  $('#prevStar').onclick=()=>step(-1);$('#nextStar').onclick=()=>step(1)
  $('#saveStar').onclick=()=>{
   if(fav)saved.delete(t.id);else saved.add(t.id)
   try{localStorage.setItem('seti-stars-v1',JSON.stringify([...saved]))}catch{}
   setMode(mode)
  }
  $('#doJob').onclick=()=>guide(t);$('#newStar').onclick=()=>newStudy(t)
 }
 function setMode(value){
  mode=value; shown=all.filter(t=>mode==='all'||(mode==='saved'?saved.has(t.id):t.jobs.length))
  $$('#modes [data-mode]').forEach(b=>{b.classList.toggle('on',b.dataset.mode===mode);b.setAttribute('aria-pressed',String(b.dataset.mode===mode))})
  $('#starCount').textContent=shown.length+' 个'
  $('#emptySky').textContent=mode==='saved'?'尚无收藏，点击星形按钮收藏恒星':'尚无已登记的研究假设'
  $('#emptySky').hidden=shown.length>0
  if(selected&&!shown.includes(selected))clearSelection()
  else {panel();draw()}
  if(shown.length && !plotted.length && W && mode!=='all')pointAt(shown[0].h*15,shown[0].d,1)
 }
 function writeLink(){
  if(!location.protocol.startsWith('http')&&location.protocol!=='file:')return
  try{history.replaceState(null,'','#map-'+selected.id)}catch{}
 }
 function select(t,center=true){
  selected=t;hover=null;hint.hidden=true
  if(center)pointAt(t.h*15,t.d,Math.max(1.85,zoom))
  input.value='';options.hidden=true
  if(!shown.includes(t))setMode('all')
  else {panel();draw()}
  writeLink()
 }
 function step(dir){if(shown.length)select(shown[(shown.indexOf(selected)+dir+shown.length)%shown.length])}
 window.locateTarget=id=>{
  const t=find(id)
  if(t){select(t);$('#map').scrollIntoView({block:'start'})}
 }
 $('#modes').onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.dataset.mode)setMode(b.dataset.mode)
  if(b.dataset.layer){b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'));draw()}
 }
 let pickables=[],active=0
 const key=s=>s.toUpperCase().replace(/[\s-]/g,'')
 function search(){
  const q=key(input.value)
  function rank(t){
   if(t.id===q||t.id==='HIP'+q||key(t.proper)===q&&q)return 0
   if(t.alias===q&&q)return 1
   if(t.id.startsWith(q)||t.id.startsWith('HIP'+q))return 2
   return [t.id,t.alias,t.con,t.english,t.proper].some(a=>a&&key(a).includes(q))?3:4
  }
  pickables=q?all.map(t=>[t,rank(t)]).filter(p=>p[1]<4).sort((a,b)=>a[1]-b[1]).slice(0,25).map(p=>p[0]):['GJ699','GJ244','GJ280','GJ768','HIP54677'].map(find)
  active=0;options.hidden=false;options.scrollTop=0
  options.innerHTML=pickables.map((t,i)=>'<button data-option="'+i+'" class="'+(i?'':'on')+'">'+t.name+'<small>'+[t.proper||t.alias,t.con].filter(Boolean).join(' · ')+'</small></button>').join('')||'<p>当前 818 个目标中无此编号</p>'
 }
 function choose(t){if(!t)return;input.blur();select(t);$('#map').scrollIntoView({block:'start'})}
 input.onfocus=input.oninput=search
 $('#findStar').onclick=()=>{search();if(key(input.value))choose(pickables[active])}
 options.onclick=e=>{const b=e.target.closest('button');if(b)choose(pickables[+b.dataset.option])}
 document.addEventListener('click',e=>{if(!e.target.closest('.mapfind'))options.hidden=true})
 input.onkeydown=e=>{
  if(e.key==='Escape'&&!options.hidden){e.preventDefault();options.hidden=true;return}
  if(options.hidden)search()
  if(e.key==='Enter'){choose(pickables[active]);return}
  if(['ArrowDown','ArrowUp'].includes(e.key)&&pickables.length){
   e.preventDefault();active=(active+(e.key==='ArrowDown'?1:-1)+pickables.length)%pickables.length
   Array.from(options.children).forEach((b,i)=>b.classList.toggle('on',i===active))
   options.children[active].scrollIntoView({block:'nearest'})
  }
 }
 $('#credits').onclick=()=>openPanel('<em>STAR ATLAS / J2000</em><h2>星图数据与定位</h2><p>以地球为观察点，按 J2000 赤道坐标展开。赤经向左增大，赤纬向上增大。主图采用球极投影，中心附近北向上，东向左。亮点是可选目标，颜色表示研究状态。较暗的参考星用于定位，不能选中。星点大小按视星等分级，与射电信号强度无关。全天导航采用 Hammer 等面积投影，亮区为当前视野。光年距离由星表的秒差距换算。</p><p>818 个目标是 <a href="https://seti.berkeley.edu/listen2019/opendata.html" target="_blank" rel="noopener">Breakthrough Listen 公开 L 波段目录 ↗</a> 中不同的 Source 名称。同一天体可能有不同编号。系统级目标选用标注的主星分量定位，重叠星点可以连续点击切换。</p><p>目标位置、距离、光谱和星座摘编自 David Nash / Astronomy Nexus 的 <a href="https://github.com/astronexus/HYG-Database/tree/main/hyg" target="_blank" rel="noopener">HYG v4.0 ↗</a>。筛选、交叉匹配、单位换算后的星表数据以 <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0 ↗</a> 共享。参考星取自同一星表，视星等不超过 6.8。星座连线采用 <a href="https://github.com/ofrohn/d3-celestial" target="_blank" rel="noopener">Olaf Frohn · D3-Celestial ↗</a>，仅辅助定位。收藏保存在本浏览器。</p>')
 const rad=Math.PI/180,pi=Math.PI,tau=2*pi
 const vec=(ra,dec)=>{const a=ra*rad,b=dec*rad;return [Math.cos(a)*Math.cos(b),Math.sin(a)*Math.cos(b),Math.sin(b)]}
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
 const nav=$('#overview'),ng=nav.getContext('2d')
 let center,west,north,unit,frame=0,moveFrame=0
 const backdrop=[]
 for(let i=0;i<fieldStars.length;i+=3)backdrop.push([vec(fieldStars[i]/1000,fieldStars[i+1]/1000),fieldStars[i+2]/10])
 for(const t of all)t.v=vec(15*t.h,t.d)
 const figures=skyFigures.map(([id,rank,lines])=>{
  const paths=lines.map(path=>path.map(([a,b])=>vec(a,b)))
  const pts=paths.flat(),avg=[0,1,2].map(i=>pts.reduce((v,p)=>v+p[i],0)/pts.length)
  return {id,rank,paths,anchor:avg.map(v=>v/Math.hypot(...avg))}
 })
 // Local stereographic plane, with east on the left.
 function basis(){
  center=vec(cx,cy);west=vec(cx-90,0);north=vec(cx,cy+90)
  unit=Math.max(H*.55,Math.min(W*.36,H*.77))*zoom
 }
 function project(p){
  const k=1+dot(p,center)
  if(k<.06)return null
  return [W/2+unit*2*dot(p,west)/k,H/2-unit*2*dot(p,north)/k]
 }
 function toSky(x,y){
  const u=(x-W/2)/(2*unit),v=(H/2-y)/(2*unit),r=u*u+v*v
  const d=[0,1,2].map(i=>((1-r)*center[i]+2*u*west[i]+2*v*north[i])/(1+r))
  return [mod(Math.atan2(d[1],d[0])/rad),Math.asin(clamp(d[2],-1,1))/rad]
 }
 function inside(p,pad=0){return p&&p[0]>=pad&&p[1]>=pad&&p[0]<W-pad&&p[1]<H-pad}
 function posRead(ra,dec){
  $('#cursorPosition').textContent='RA '+time(ra/15)+'   DEC '+fmt(dec)
 }
 function pointAt(a,b,z=zoom){
  cancelAnimationFrame(moveFrame)
  hint.hidden=true;hover=null
  const from=[cx,cy,zoom],delta=mod(a-cx+180)-180
  const duration=matchMedia('(prefers-reduced-motion:reduce)').matches?0:460,start=performance.now()
  const step=now=>{
   const t=duration?1-(1-clamp((now-start)/duration,0,1))**3:1
   cx=mod(from[0]+delta*t);cy=from[1]+(b-from[1])*t;zoom=from[2]+(z-from[2])*t
   draw()
   if(t<1)moveFrame=requestAnimationFrame(step)
  }
  step(start)
 }
 function clearSelection(){
  selected=hover=null;hint.hidden=true;panel();draw()
  try{if(location.hash.startsWith('#map-'))history.replaceState(null,'','#map')}catch{}
 }
 function line(a,b,u,v){g.beginPath();g.moveTo(a,b);g.lineTo(u,v);g.stroke()}
 function disc(ctx,x,y,r,color){
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill()
 }
 function curve(path){
  let prev
  for(const v of path){
   const p=project(v)
   if(p){
    if(prev)g.lineTo(...p);else g.moveTo(...p)
   }
   prev=p
  }
 }
 const gridSets=new Map()
 function grid(){
  const pitch=unit<230?30:unit<465?15:unit<1200?10:unit<2500?5:2
  if(!gridSets.has(pitch)){
   const paths=[],step=Math.min(pitch/3,3)
   for(let ra=0;ra<360;ra+=pitch){
    const path=[]
    for(let i=0;i<=Math.round(180/step);i++)path.push(vec(ra,-90+step*i))
    paths.push(path)
   }
   for(let dec=-90+pitch;dec<90;dec+=pitch){
    const path=[]
    for(let i=0;i<=Math.round(360/step);i++)path.push(vec(i*step,dec))
    paths.push(path)
   }
   gridSets.set(pitch,paths)
  }
  g.beginPath()
  for(const path of gridSets.get(pitch))curve(path)
  g.strokeStyle='#8aaade32';g.lineWidth=.72;g.stroke()
  g.font='10px Menlo,monospace';g.fillStyle='#98abcd';g.textAlign='center'
  // Label actual grid crossings near the frame, leaving the center clear.
  function ruler(horizontal){
   const length=horizontal?W:H,end=length-(horizontal?62:34)
   let prev=toSky(horizontal?0:30,horizontal?H-18:0)[horizontal?0:1],last=-100
   for(let i=4;i<end;i+=4){
    const v=toSky(horizontal?i:30,horizontal?H-18:i)[horizontal?0:1]
    const dv=mod(v-prev+180)-180
    const tick=(dv>0?Math.ceil(prev/pitch):Math.floor(prev/pitch))*pitch
    const f=(tick-prev)/dv
    if(f>=0&&f<1&&i>(horizontal?45:58)&&i-last>(horizontal?64:43)){
     const pos=i-4+4*f,ra=mod(tick)
     const title=horizontal?(ra%15===0?ra/15+'ʰ':Math.floor(ra/15)+'ʰ'+(ra%15)*4+'ᵐ'):(tick>0?'+':'')+tick+'°'
     const x=horizontal?pos:24,y=horizontal?H-12:pos+3
     g.save();g.strokeStyle='#050c1e';g.lineWidth=3;g.strokeText(title,x,y);g.restore();g.fillText(title,x,y)
     last=i
    }
    prev=v
   }
  }
  ruler(true);ruler(false)
 }
 function chart(){
  g.clearRect(0,0,W,H)
  const has=k=>$('[data-layer="'+k+'"]').getAttribute('aria-pressed')==='true'
  const labelsOn=has('names'),linesOn=has('figures')
  if(has('grid'))grid()
  if(linesOn){
   for(const {paths,rank} of figures){
    g.beginPath()
    for(const p of paths)curve(p)
    g.strokeStyle=rank===1?'#86b4f47a':'#809bdc42';g.lineWidth=rank===1?1:.78;g.stroke()
   }
  }
  if(mode==='all'){
   g.fillStyle='#cadaff'
   for(const [v,m] of backdrop){
    const p=project(v)
    if(!inside(p))continue
    const bright=clamp((7-m)/6,0,1)
    g.globalAlpha=.21+bright*.58
    const r=.35+bright**2*1.09+Math.log(zoom)*.14
    g.beginPath();g.arc(...p,r,0,tau);g.fill()
   }
   g.globalAlpha=1
  }
  plotted=[];tags=[]
  for(const t of shown){
   const p=project(t.v)
   if(!inside(p))continue
   const [x,y]=p,sel=t===selected,hot=t.jobs.length
   const color=hot?t.jobs.some(j=>facts(j).length)?'#6defcb':'#d39aff':'#a6d9ff'
   const bright=clamp((8-(t.mag??8))/7,0,1)
   const r=(sel?3.75:hot?3:1.38+1.38*bright)+Math.log(zoom)*.24
   plotted.push({t,x,y,sel})
   const glow=g.createRadialGradient(x,y,0,x,y,r*4)
   glow.addColorStop(0,color+'91');glow.addColorStop(.36,color+'32');glow.addColorStop(1,color+'00')
   g.fillStyle=glow;g.fillRect(x-4*r,y-4*r,r*8,r*8)
   disc(g,x,y,r,hot?color:bright>.7?'#f3fbff':'#b6dcff')
   if(hot||saved.has(t.id)||t===hover){
    g.strokeStyle=saved.has(t.id)?'#ffda83':color;g.lineWidth=1
    g.beginPath();g.arc(x,y,6.5,0,tau);g.stroke()
   }
   if(sel){
    g.lineWidth=1.4;g.strokeStyle='#85e5ff'
    for(let i=0;i<4;i++){
     const a=pi*i/2
     g.beginPath();g.arc(x,y,14,a+.17,a+pi/2-.17);g.stroke()
     line(x+Math.cos(a)*10,y+Math.sin(a)*10,x+Math.cos(a)*20,y+Math.sin(a)*20)
    }
   }
  }
  const occupied=[[0,0,268,40],[W-59,H-165,59,165],[0,H-25,W,25],[0,0,40,H]]
  const conflicts=(x,y,w,h)=>occupied.some(([a,b,u,v])=>x<a+u&&x+w>a&&y<b+v&&y+h>b)
  const named=plotted.slice().sort((a,b)=>Number(b.sel)-Number(a.sel)||Number(!!b.t.jobs.length)-Number(!!a.t.jobs.length)||(a.t.mag??15)-(b.t.mag??15))
  for(const {x,y,t,sel} of named){
   if(!sel&&(!labelsOn||(!t.proper&&!t.jobs.length&&zoom<3.5)||tags.length>W/103+zoom*1.3))continue
   const name=sel?t.name:(t.proper||t.name)
   g.font=sel?'bold 12px Menlo,monospace':'12px -apple-system, sans-serif'
   const width=g.measureText(name).width+12,offset=sel?23:8
   let a=x+offset,b=y-24
   if(a+width>W-10)a=x-width-offset
   if(b<5)b=y+6
   if(!sel&&(a<4||b>H-24||conflicts(a-8,b-7,width+16,35))){
    a=x-width/2;b=y+9
    if(a<4||a+width>W-4||conflicts(a-4,b-4,width+8,29))continue
   }
   a=clamp(a,4,W-width-4);b=clamp(b,4,H-25)
   occupied.push([a,b,width,21]);tags.push({a,b,w:width,t})
   g.textAlign='center';g.fillStyle=sel?'#17445af2':'#070f1fad'
   g.beginPath();g.roundRect(a,b,width,21,5);g.fill()
   g.fillStyle=sel?'#c9f8ff':'#cfdefa';g.fillText(name,a+width/2,b+15)
  }
  if(linesOn&&labelsOn){
   g.font='500 12px -apple-system,sans-serif';g.textAlign='center'
   for(const {anchor,id,rank} of figures){
    if(!cons[id]||rank>1&&zoom<1.5)continue
    const p=project(anchor)
    if(!inside(p,50))continue
    const [x,y]=p
    if(conflicts(x-43,y+4,86,33))continue
    occupied.push([x-40,y+4,80,33])
    g.fillStyle='#93a6ce';g.fillText(cons[id].split('').join(' '),x,y+24)
   }
  }
 }
 function hammer(a,b){
  const h=(180-a)*rad/2,d=b*rad,q=Math.sqrt(1+Math.cos(d)*Math.cos(h))
  return [150+146*Math.cos(d)*Math.sin(h)/q,76-73*Math.sin(d)/q]
 }
 function inverseHammer(x,y){
  const r=x*x+y*y
  if(r>1)return null
  const k=Math.sqrt(2-r)
  return [mod(180-2*Math.atan2(k*x,1-r)/rad),Math.asin(clamp(-k*y,-1,1))/rad]
 }
 nav.width=600;nav.height=304;ng.scale(2,2)
 const mini=[]
 for(let y=3;y<149;y+=3)for(let x=4;x<296;x+=3){
  const a=inverseHammer((x-150)/146,(y-76)/73)
  if(a)mini.push([x,y,vec(...a)])
 }
 for(const t of all)t.mini=hammer(t.h*15,t.d)
 function overview(){
  ng.clearRect(0,0,300,152);ng.save()
  ng.beginPath();ng.ellipse(150,76,146,73,0,0,tau);ng.fillStyle='#080f20';ng.fill();ng.strokeStyle='#4c628c';ng.stroke();ng.clip()
  ng.fillStyle='#183c59'
  for(const [x,y,v] of mini)if(inside(project(v)))ng.fillRect(x-1.5,y-1.5,3,3)
  ng.strokeStyle='#7591b743';ng.lineWidth=.75;ng.beginPath()
  for(let a=0;a<=360;a+=45)for(let b=-90;b<=90;b+=5){const p=hammer(a,b);if(b===-90)ng.moveTo(...p);else ng.lineTo(...p)}
  for(let b=-60;b<=60;b+=30)for(let a=0;a<=360;a+=5){const p=hammer(a,b);if(!a)ng.moveTo(...p);else ng.lineTo(...p)}
  ng.stroke()
  for(const t of shown)disc(ng,...t.mini,1,inside(project(t.v))?'#b3ecff':'#778abaab')
  ng.strokeStyle='#73dfff';ng.lineWidth=1;ng.beginPath()
  let last=null
  for(const [x,y,u,v] of [[0,0,W,0],[W,0,W,H],[W,H,0,H],[0,H,0,0]]){
   for(let i=0;i<=48;i++){
    const p=hammer(...toSky(x+(u-x)*i/48,y+(v-y)*i/48))
    if(!last||Math.hypot(last[0]-p[0],last[1]-p[1])>35)ng.moveTo(...p)
    else ng.lineTo(...p)
    last=p
   }
  }
  ng.stroke()
  const [x,y]=hammer(cx,cy)
  disc(ng,x,y,3,'#ecfcff')
  ng.beginPath();ng.arc(x,y,6,0,tau);ng.stroke()
  ng.restore()
  $('#fieldWidth').textContent='水平视场 '+(4*Math.atan(W/(4*unit))/rad).toFixed(1)+'°'
 }
 nav.onclick=e=>{
  const p=inverseHammer((300*e.offsetX/nav.clientWidth-150)/146,(152*e.offsetY/nav.clientHeight-76)/73)
  if(p)pointAt(...p)
 }
 nav.onkeydown=e=>{
  const d={ArrowUp:[0,12],ArrowDown:[0,-12],ArrowLeft:[20,0],ArrowRight:[-20,0]}[e.key]
  if(d){e.preventDefault();pointAt(mod(cx+d[0]),clamp(cy+d[1],-90,90))}
  if(e.key==='Enter'||e.key===' '){e.preventDefault();$('#resetSky').click()}
 }
 function draw(){
  if(!W||!H)return
  basis();chart();overview();posRead(cx,cy)
  $('#scale').textContent=zoom.toFixed(1)+'×'
  $('#starCount').textContent='视野内 '+plotted.length+' / '+shown.length
  $('#plus').disabled=zoom>=16;$('#minus').disabled=zoom<=1
  const out=selected&&!inside(project(selected.v))
  $('#navHint').textContent=out?'目标在视野外':'点击切换天区'
  $('#centerStar').classList.toggle('offscreen',!!out)
  $('#emptySky').hidden=!!plotted.length
  $('#emptySky').textContent=shown.length?'当前天区没有匹配目标':mode==='saved'?'尚无收藏，选星后可收藏':'尚无已登记的研究假设'
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw()})}
 function resize(){
  const ratio=Math.min(Math.max(window.devicePixelRatio||1,1.5),2)
  W=c.clientWidth;H=c.clientHeight;c.width=Math.round(W*ratio);c.height=Math.round(H*ratio)
  g.setTransform(ratio,0,0,ratio,0,0);draw()
 }
 new ResizeObserver(resize).observe(c)
 function scale(k,x=W/2,y=H/2){
  cancelAnimationFrame(moveFrame)
  const target=toSky(x,y)
  zoom=clamp(zoom*k,1,16)
  for(let i=0;i<3;i++){
   basis()
   const q=toSky(x,y)
   cx=mod(cx+mod(target[0]-q[0]+180)-180)
   cy=clamp(cy+target[1]-q[1],-90,90)
  }
  basis();hint.hidden=true;hover=null;schedule()
 }
 $('#plus').onclick=()=>scale(1.5);$('#minus').onclick=()=>scale(1/1.5)
 $('#centerStar').onclick=()=>selected?pointAt(selected.h*15,selected.d):$('#resetSky').click()
 $('#resetSky').onclick=()=>pointAt(168,34,1)
 const expand=$('#expandAtlas')
 function expandMap(){
  const active=$('#map').classList.toggle('expanded')
  document.body.classList.toggle('atlasOpen',active)
  expand.setAttribute('aria-pressed',String(active))
  expand.title=active?'收起星图':'展开星图';expand.setAttribute('aria-label',expand.title)
  expand.innerHTML=active?icon('x') :expand.dataset.original
  options.hidden=true;hint.hidden=true
  if(active)$('#map').scrollTop=0
  else $('#map').scrollIntoView({behavior:'instant',block:'start'})
 }
 expand.dataset.original=expand.innerHTML
 expand.onclick=expandMap
 document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||dialog.open||!options.hidden||e.defaultPrevented)return
  if(document.body.classList.contains('atlasOpen'))expandMap()
  else if(selected&&$('#map').contains(document.activeElement))clearSelection()
 })
 c.onwheel=e=>{
  if((zoom<=1&&e.deltaY>0)||(zoom>=16&&e.deltaY<0))return
  e.preventDefault();scale(Math.exp(clamp(-e.deltaY*(e.ctrlKey?.01:.002),-.6,.6)),e.offsetX,e.offsetY)
 }
 c.ondblclick=e=>{const p=toSky(e.offsetX,e.offsetY);pointAt(...p,Math.min(16,zoom*1.8))}
 c.onkeydown=e=>{
  if(['ArrowRight','ArrowLeft','+','=','-'].includes(e.key)){e.preventDefault();if(e.key.startsWith('Arrow'))step(e.key==='ArrowLeft'?-1:1);else scale(e.key==='-'?1/1.5:1.5)}
 }
 function hits(x,y,limit){
  const tag=tags.find(v=>x>=v.a&&x<v.a+v.w&&y>=v.b&&y<v.b+21)
  if(tag)return [[0,tag.t]]
  return plotted.map(p=>[Math.hypot(p.x-x,p.y-y),p.t]).filter(v=>v[0]<limit).sort((a,b)=>a[0]-b[0])
 }
 const fingers=new Map()
 let drag,pinch=0
 const span=()=>{const [a,b]=[...fingers.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
 c.onpointerdown=e=>{
  if(e.button!==0)return
  cancelAnimationFrame(moveFrame)
  c.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{x:e.offsetX,y:e.offsetY})
  drag={x:e.clientX,y:e.clientY,cx,cy,moved:fingers.size>1};hint.hidden=true;hover=null
  if(fingers.size===2)pinch=span()
 }
 c.onpointermove=e=>{
  if(fingers.has(e.pointerId)){
   fingers.set(e.pointerId,{x:e.offsetX,y:e.offsetY})
   if(fingers.size>=2){
    const [a,b]=[...fingers.values()],d=span()
    if(pinch>0&&d)scale(d/pinch,(a.x+b.x)/2,(a.y+b.y)/2)
    pinch=d;return
   }
   if(!drag)return
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y
   if(!drag.moved&&Math.hypot(dx,dy)<4)return
   drag.moved=true;cx=mod(drag.cx+dx/(unit*rad*Math.max(.36,Math.cos(drag.cy*rad))))
   cy=clamp(drag.cy+dy/unit/rad,-90,90);c.style.cursor='grabbing';schedule();return
  }
  const t=hits(e.offsetX,e.offsetY,9)[0]?.[1]
  hint.hidden=!t;c.style.cursor=t?'pointer':'grab'
  if(hover!==t){hover=t;draw()}
  if(t){
   hint.textContent=t.name+' · '+(t.con||'')+(t.dist?' · '+t.dist+' 光年':'')
   hint.style.left=clamp(e.offsetX+14,2,W-hint.offsetWidth-4)+'px';hint.style.top=(e.offsetY<50?e.offsetY+20:e.offsetY-42)+'px'
   posRead(t.h*15,t.d)
  }else posRead(...toSky(e.offsetX,e.offsetY))
 }
 c.onpointerup=e=>{
  fingers.delete(e.pointerId)
  const moved=!drag||drag.moved;drag=null;c.style.cursor='grab'
  if(moved)return
  const near=hits(e.offsetX,e.offsetY,e.pointerType==='touch'?19:10)
  if(!near.length)return
  const tied=near.filter(x=>x[0]-near[0][0]<.6).map(x=>x[1])
  select(tied[(tied.indexOf(selected)+1)%tied.length],false)
 }
 c.onpointerleave=()=>{hint.hidden=true;hover=null;schedule()}
 c.onpointercancel=e=>{fingers.delete(e.pointerId);drag=null}
 function follow(){
  const id=location.hash.match(/^#map-((?:HIP|GJ)[\d.A-Z]+)$/)?.[1]
  if(find(id))window.locateTarget(id)
 }
 window.addEventListener('hashchange',follow)
 window.addEventListener('proofsync',updateStudies)
 updateStudies();resize();follow();bootResearch()
})()
