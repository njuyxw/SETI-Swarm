'use strict'
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s))
const L=(k,...a)=>window.i18n.t(k,...a)
const paths={
 book:'M12 6q-4-4-10-2v15q5-2 10 2 5-4 10-2V4q-6-2-10 2v15',
 menu:'M3 6h18M3 12h18M3 18h18',x:'m6 6 12 12M18 6 6 18',
 upRight:'M5 19 19 5M6 5h13v13',down:'M12 3v18M5 14l7 7 7-7',right:'M3 12h18m-7-7 7 7-7 7',
 terminal:'m4 5 7 7-7 7m9 0h8',radio:'M8 7a7 7 0 0 0 0 10m8 0a7 7 0 0 0 0-10M5 4a11 11 0 0 0 0 16m14 0a11 11 0 0 0 0-16M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 play:'M6 4 19 12 6 20Z',pause:'M7 5h3v14H7zM15 5h3v14h-3z',skip:'m4 5 11 7-11 7z M19 5v14',
 signal:'M1 11v2m3-6v10m3-7v4M10 3v18m3-15v12m3-9v6m3-10v14m3-9v4',
 orbit:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM4 12C-8 28 32 5 20 6h-2M20 1v4m-2-2h4',
 layers:'M2 7 12 2l10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 cross:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM1 12h5m12 0h5M12 1v5m0 12v5M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 scope:'M3 11q2 11 13 6L4 5q-1 3-1 6Zm7 8-2 3h9l-3-4M10 11l5-5m-1-4q7 0 8 8m-8-4q3 0 4 4',
 shield:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6ZM8 12l3 3 5-6',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
 branch:'M8 4a2 2 0 1 0-4 0 2 2 0 1 0 4 0ZM8 20a2 2 0 1 0-4 0 2 2 0 1 0 4 0ZM20 6a2 2 0 1 0-4 0 2 2 0 1 0 4 0ZM6 6v12m0-2Q7 12 13 12 18 12 18 8',
 copy:'M8 8h13v13H8zM4 16H3V3h13v1',download:'M12 2v13m-5-5 5 5 5-5M3 16v5h18v-5'
}
function icon(k){return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="'+(['play','pause','skip'].includes(k)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'}
$$('[data-icon]').forEach(x=>x.innerHTML=icon(x.dataset.icon))
const dialog=$('#dialog'), box=$('#content')
function closeMenu(){$('#nav').classList.remove('open');$('.menu').setAttribute('aria-expanded','false')}
$('.menu').onclick=()=>$('.menu').setAttribute('aria-expanded',$('#nav').classList.toggle('open'))
$$('nav a').forEach(a=>a.onclick=()=>{
 $$('nav a').forEach(x=>x.classList.toggle('selected',x===a))
 closeMenu()
})
if('IntersectionObserver' in window){
 const navLinks=$$('nav a'), secs=navLinks.map(a=>$(a.getAttribute('href'))).filter(Boolean)
 const spy=new IntersectionObserver(entries=>{
  const vis=entries.filter(e=>e.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio)[0]
  if(vis)navLinks.forEach(a=>a.classList.toggle('selected',a.getAttribute('href')==='#'+vis.target.id))
 },{rootMargin:'-20% 0px -60% 0px',threshold:[0,.1,.25]})
 secs.forEach(s=>spy.observe(s))
}
function openPanel(html){
 closeMenu();box.innerHTML=html
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
}
$('.close').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
function copyGuide(){
 const prompt=$('#prompt')
 prompt.select()
 function fallback(){try{if(!document.execCommand('copy'))throw Error();$('#copy').textContent=L('copyDone')}catch{$('#copy').textContent=L('copyManual')}}
 if(!navigator.clipboard)return fallback()
 navigator.clipboard.writeText(prompt.value).then(()=>$('#copy').textContent=L('copyDone'),fallback)
}
let audio,ambient=[]
$('.bars').innerHTML=[7,15,20,10,16,8].map((n,i)=>'<i style="height:'+n+'px;animation-delay:-'+(i*.3)+'s"></i>').join('')
function startAudio(){
 if(!audio)audio=new (window.AudioContext||window.webkitAudioContext)()
 if(audio.state==='suspended')audio.resume()
}
function makeTone(hz,vol,rate){
 const node=audio.createOscillator(),gain=audio.createGain(),lfo=audio.createOscillator(),lfoGain=audio.createGain()
 node.frequency.value=hz
 gain.gain.value=0;gain.gain.linearRampToValueAtTime(vol,audio.currentTime+.55)
 lfo.frequency.value=rate;lfoGain.gain.value=vol*.62
 lfo.connect(lfoGain);lfoGain.connect(gain.gain)
 node.connect(gain);gain.connect(audio.destination)
 node.start();lfo.start()
 return ()=>{const now=audio.currentTime;gain.gain.cancelScheduledValues(now);gain.gain.setTargetAtTime(0,now,.08);lfoGain.gain.setTargetAtTime(0,now,.08);node.stop(now+.5);lfo.stop(now+.5)}
}
function syncSoundLabel(){
 const b=$('#sound')
 b.title=L(ambient.length?'soundOff':'soundOn')
 b.setAttribute('aria-label',b.title)
}
$('#sound').onclick=()=>{
 startAudio()
 if(ambient.length){ambient.forEach(stop=>stop());ambient=[]}
 else ambient=[110,164.81,220.15,277.18,329.63,493.88].map((x,i)=>makeTone(x,.028/(1+i*.62),.04+i*.023))
 $('#sound').setAttribute('aria-pressed',!!ambient.length)
 syncSoundLabel()
}
// NASA deep-space orbital horizon & subtle telemetry reticle canvas.
function paintSky(){
 const canvas=$('#stars'),ctx=canvas.getContext('2d')
 const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(2,window.devicePixelRatio||1)
 canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
 ctx.scale(dpr,dpr)
 ctx.clearRect(0,0,w,h)
 let seed=301
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const count=Math.floor(w*h/780)
 for(let i=0;i<count;i++){
  const x=rand()*w,y=rand()*h
  const strength=Math.pow(rand(),4)
  const distance=Math.hypot((x/w-.5)*1.7,(y/h-.52)*1.8)
  ctx.globalAlpha=(.22+.72*strength)*Math.min(1,.18+distance*1.3)
  ctx.fillStyle=i%11===0?'#7cc4fa':i%29===0?'#ffd1a6':'#eef4ff'
  ctx.beginPath();ctx.arc(x,y,.38+strength*.75,0,2*Math.PI);ctx.fill()
 }
 // Subtle orbital telemetry arcs
 const cx=w*.5,cy=h*.54,r0=Math.min(w,h)*.44
 ctx.save()
 ctx.strokeStyle='rgba(88,184,255,0.11)'
 ctx.lineWidth=1
 for(const k of [.65,1,1.38]){
  ctx.beginPath();ctx.arc(cx,cy,r0*k,0,Math.PI*2);ctx.stroke()
 }
 ctx.strokeStyle='rgba(252,61,33,0.16)'
 ctx.beginPath();ctx.arc(cx,cy,r0*1.0,-Math.PI*.78,-Math.PI*.56);ctx.stroke()
 ctx.beginPath();ctx.arc(cx,cy,r0*1.0,Math.PI*.12,Math.PI*.28);ctx.stroke()
 ctx.restore()
}
new ResizeObserver(paintSky).observe($('#hero'))

let items=[],online=false,filter='all',shelfType='all',memoryOnly=false,disconnected=false
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const sourceLink=s=>'<a target="_blank" rel="noreferrer" href="'+esc(s)+'">'+esc(new URL(s).hostname)+' ↗</a>'
const repoName=url=>new URL(url).pathname.split('/').slice(1,3).join('/')
// Supply display labels for link submissions without changing stored or exported records.
function displayStudy(j){
 return j.github?{...j,title:repoName(j.github),scope:j.star||'GitHub'}:j
}
const studies=()=>items.filter(x=>x.kind==='study').map(displayStudy)
function studyHeading(j){
 if(!j.github)return '<em>'+esc(j.scope||j.star)+'</em><strong>'+esc(j.title)+'</strong>'
 return '<em>'+esc(j.star||'GitHub')+'</em><strong>'+esc(j.title)+'<span class="summaryPreview">'+esc(j.summary)+'</span></strong>'
}
const children=(j,kind)=>items.filter(x=>x.study===j.id&&x.kind===kind)
const facts=j=>children(j,'receipt'),reviews=j=>children(j,'review')
const starFor=id=>window.starIndex.find(s=>s.id===id)
const stanceLabel=k=>({support:L('stanceSupport'),challenge:L('stanceChallenge'),unclear:L('stanceUnclear')})[k]
const hosted=!!document.querySelector('meta[name="swarm-host"][content="github"]')
const issueBase='https://github.com/njuyxw/SETI-Swarm/issues'
function publishOnGitHub(record,packet){
 let url,body
 if(record.kind==='study'){
  need(record.github,L('publicFormat'))
  const old=studies().find(j=>j.github&&dedup(j)===dedup(record))
  if(old){openStudy(old);return}
  const target=record.star?'### Target\n'+record.star+'\n\n':''
  body='### GitHub\n'+record.github+'\n\n'+target+'### Summary\n'+record.summary
  url=new URL(issueBase+'/new')
  url.searchParams.set('title','[Study] '+repoName(record.github)+(record.star?' · '+record.star:''))
  url.searchParams.set('body',body)
  if(url.href.length>1900)url.searchParams.delete('body')
 }else{
  const parent=studies().find(j=>j.id===record.study)
  need(parent?.issue,L('errMissingStudy'))
  body='```json\n'+JSON.stringify(packet)+'\n```'
  need(body.length<=65000,L('publicLength'))
  url=new URL(issueBase+'/'+parent.issue+'#issuecomment-new')
 }
 const manual=!url.searchParams.has('body')
 openPanel('<em>GITHUB // SETI SWARM</em><h2>'+L('githubContinue')+'</h2><p>'+L(manual?'githubPaste':'githubConfirm')+'</p>'+
   '<textarea id="prompt" readonly aria-label="GitHub Markdown"></textarea><div class="modalfoot">'+
   '<button class="secondary" id="copy">'+icon('copy')+L('githubCopy')+'</button>'+
   '<a class="primary githubGo" id="githubGo" rel="noopener noreferrer" target="_blank">'+L('githubOpen')+icon('upRight')+'</a></div>'+
   '<p class="small">'+L('publicSync')+'</p>')
 $('#prompt').value=body
 $('#githubGo').href=url.href
 $('#copy').onclick=copyGuide
}
const stateKey='seti-research-v2'
const stateCode=j=>j.labels?.includes('challenged')||reviews(j).some(x=>x.stance==='challenge')?'debate':reviews(j).length?'review':'pending'
const stateLabel=j=>j.labels?.includes('reproduced')&&stateCode(j)!=='debate'?L('githubReproduced'):j.labels?.includes('inconclusive')&&stateCode(j)!=='debate'?L('stanceUnclear'):({debate:L('statusChallenged'),review:L('statusUnderReview'),pending:L('statusPending')})[stateCode(j)]
const empty=(title,text,action,attr)=>'<div class="blank"><div><h3>'+title+'</h3><p>'+text+'</p></div><button class="secondary" '+attr+'>'+action+icon('right')+'</button></div>'
const ds=id=>window.i18n.datasetInfo(id,catalog.datasets[id])

function renderResearch(){
 const q=$('#query').value.toUpperCase().replaceAll(' ','')
 const list=studies().filter(j=>(filter==='all'||(filter==='fact'?facts(j).length:filter==='new'?!reviews(j).length:stateCode(j)==='debate'))&&[j.scope,j.star,j.title,j.github,j.summary].join(' ').toUpperCase().replaceAll(' ','').includes(q))
 if(disconnected){
  $('#state').textContent=L(hosted?'publicError':'stateDisconnected')
 }else{
  const modeLbl=hosted?'GITHUB':online?L('stateLocalServer'):memoryOnly?L('stateSessionOnly'):L('stateBrowserLocal')
  $('#state').textContent=L('stateCount',modeLbl,studies().length)
 }
 $('#studies').innerHTML=list.map(j=>'<button class="entry" data-study="'+esc(j.id)+'">'+studyHeading(j)+'<small>'+L('entryMeta',reviews(j).length,facts(j).length)+'</small><span class="status">'+stateLabel(j)+'</span>'+icon('upRight')+'</button>').join('')||
  (studies().length?'<p class="note">'+L('noMatchingStudies')+'</p>':empty(L('emptyBoardTitle'),L('emptyBoardText'),L('emptyBoardAction'),'data-new'))
 $('#proofs').innerHTML=items.filter(x=>x.kind==='receipt').map(x=>{
   const j=studies().find(s=>s.id===x.study)
   return '<button class="entry" data-study="'+esc(j.id)+'">'+studyHeading(j)+'<small>'+L('proofMeta',x.facts.length)+'</small><span class="status done">'+L('proofBadge')+'</span>'+icon('upRight')+'</button>'
 }).join('')||empty(L('emptyProofTitle'),L('emptyProofText'),L('emptyProofAction'),'data-board')
 window.dispatchEvent(new Event('proofsync'))
}
async function syncResearch(){
 if(hosted){
  try{
   const response=await fetch('research.json',{cache:'no-cache'})
   const data=await response.json()
   if(!response.ok||data.root!==catalog.root||!Array.isArray(data.items))throw Error()
   items=data.items
   disconnected=false
  }catch{disconnected=true}
  renderResearch()
  return
 }
 if(location.protocol.startsWith('http')){
  try{
   const r=await fetch('/api/research',{cache:'no-store'}),data=await r.json()
   if(data.root!==catalog.root)throw Error()
   online=true;disconnected=false;items=data.items;renderResearch();return
  }catch{if(online){disconnected=true;$('#state').textContent=L(hosted?'publicError':'stateDisconnected');return}}
 }
 try{items=JSON.parse(localStorage.getItem(stateKey)||'[]')}catch{memoryOnly=true}
 renderResearch()
}
function renderHashes(){
 $('#hashes').textContent=Object.entries(catalog.datasets).filter(([,d])=>d.sha).map(([k,d])=>ds(k).name+'\nSHA-256  '+d.sha+'\nMERKLE   '+d.root).join('\n\n')
}
function bootResearch(){
 window.i18n.applyDom()
 syncSoundLabel()
 renderShelf(shelfType)
 renderHashes()
 syncResearch()
 window.addEventListener('focus',syncResearch)
}
function renderShelf(type){
 shelfType=type
 $('#shelf').innerHTML=Object.entries(catalog.datasets).filter(([,d])=>type==='all'||d.access===type).map(([key])=>{
  const d=ds(key)
  const tag=d.rows?'CSV · '+(d.bytes/1000000).toFixed(2)+' MB':L('tagArchive')
  return '<button class="sourceTile" data-open="'+key+'"><span class="sourceHeader"><b>'+icon(d.rows?'signal':'orbit')+'</b><em>'+tag+'</em></span><strong>'+esc(d.name)+'</strong><span class="desc">'+(d.rows?L('tileMeta',d.rows.toLocaleString('en-US'),d.sources,d.files):esc(d.fields))+'</span><span class="srcFoot">'+(d.rows?L('tileFootCsv'):L('tileFootArchive'))+icon('right')+'</span></button>'
 }).join('')
}
$('#types').onclick=e=>{
 if(!e.target.dataset.set)return
 $$('#types button').forEach(b=>b.classList.toggle('active',b===e.target))
 renderShelf(e.target.dataset.set)
}
$('#manifest').onclick=()=>{
 const a=document.createElement('a');a.download='sources.json'
 a.href=URL.createObjectURL(new Blob([JSON.stringify(catalog.datasets,null,2)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
$('#shelf').onclick=e=>{
 const id=e.target.closest('button')?.dataset.open
 if(!id||!catalog.datasets[id])return
 const d=ds(id)
 openPanel('<em>'+L('dataModalEyebrow',id)+'</em><h2>'+esc(d.name)+'</h2><p>'+esc(d.use)+'</p><h3>'+L('dataModalReadable')+'</h3><p>'+esc(d.fields)+'</p>'+(d.rows?'<div class="code">'+L('dataModalStats',d.rows.toLocaleString('en-US'),d.sources,d.files)+'<br>python3 agent.py fetch --band '+id+' --out '+id+'.csv</div><p class="small">'+L('dataModalCsvNote')+'</p>':'<p class="small">'+L('dataModalArchiveNote')+'</p>')+'<h3>'+L('dataModalLimits')+'</h3><p>'+esc(d.limit)+'</p><div class="tools"><a target="_blank" rel="noreferrer" href="'+d.url+'">'+(d.rows?L('dataModalOriginCsv'):L('dataModalOriginArchive'))+'</a><a target="_blank" rel="noreferrer" href="'+d.info+'">'+L('dataModalDocs')+'</a></div><div class="modalfoot"><button class="secondary" id="anyData">'+L('dataModalAny')+'</button><button class="primary" id="useData">'+L('dataModalUse')+'</button></div>')
 $('#useData').onclick=()=>guide(null,null,'explore',id)
 $('#anyData').onclick=()=>guide()
}
function guide(t=null,j=null,role='explore',start=null){
 const title={explore:L('guideTitleExplore'),test:L('guideTitleTest'),challenge:L('guideTitleChallenge'),receipt:L('guideTitleReceipt')}[role]
 const sources=Object.keys(catalog.datasets).filter(k=>!start||start===k).map(k=>{const d=ds(k);return k+' · '+d.name+' '+d.url}).join('\n')
 const scope=j?.scope||t?.name||(start?ds(start).name:L('guideAnyScope'))
 const research=role!=='receipt'
 openPanel('<em>AGENT // '+esc(scope)+'</em><h2>'+title+'</h2><p>'+(research?L('guideDescResearch'):L('guideDescReceipt'))+'</p>'+(research?'<div class="runMode" role="group" aria-label="'+L('modeGroupAria')+'"><button id="fresh" aria-pressed="true">'+L('modeFresh')+'</button><button id="resume" aria-pressed="false">'+L('modeResume')+'</button></div>':'')+'<textarea id="prompt" aria-label="'+L('promptAria')+'"></textarea><div class="modalfoot"><a class="secondary" download href="seti-swarm-skill.zip">'+icon('download')+L('downloadSkill')+'</a><button class="primary" id="copy">'+icon('copy')+L('copyBtn')+'</button></div><p class="small">'+(research?L('guideFootResearch'):L('guideFootReceipt'))+'</p><div class="tools"><button class="link" data-import>'+L('guideImport')+'</button><button class="link" id="back">'+(j?L('guideBackStudy'):t||start?L('guideBackAny'):L('guideBackData'))+'</button></div>')
 function setMode(again){
  $('#prompt').value=L('promptBuild',role,t,j,start,scope,sources,again)
  $('#prompt').scrollTop=0
  $('#copy').innerHTML=icon('copy')+L('copyBtn')
  if(research){
   $('#resume').setAttribute('aria-pressed',String(again))
   $('#fresh').setAttribute('aria-pressed',String(!again))
  }
 }
 setMode(false)
 if(research){$('#fresh').onclick=()=>setMode(false);$('#resume').onclick=()=>setMode(true)}
 $('#copy').onclick=copyGuide
 $('#back').onclick=()=>j?openStudy(j):t||start?guide():(dialog.close(),$('#data').scrollIntoView())
}
function openStudy(j){
 const t=starFor(j.star)
 const pair=(k,v)=>'<h3>'+k+'</h3><p>'+esc(v)+'</p>'
 const source=j.github?'<a class="repoLink" href="'+esc(j.github)+'" target="_blank" rel="noopener noreferrer">'+L('viewCode')+icon('upRight')+'</a>':sourceLink(j.source)
 const discussion=j.issue?'<p class="small"><a target="_blank" rel="noopener noreferrer" href="'+issueBase+'/'+j.issue+'">'+L('githubDiscussion')+' #'+j.issue+' ↗</a> · @'+esc(j.author)+(j.labels.includes('featured')?' · '+L('githubFeatured'):'')+'</p>':''
 const description=j.github?pair(L('summaryLabel'),j.summary)+'<p class="small">'+L('codeDisclaimer')+'</p>':
   pair(L('studyPred'),j.prediction)+pair(L('studyMethod'),j.method)+pair(L('studyFalsifier'),j.falsifier)
 const factsView=facts(j).map(f=>'<div class="code">'+L('receiptHeader',esc(ds(f.band||'L').name))+'<br>'+f.facts.map(([id,[n,m,num,min,max,d]])=>'<strong>'+esc(id)+'</strong> · '+L('receiptRowSummary',n,num,m)+'<br>'+L('receiptFreqRange',(min/1e6).toFixed(6),(max/1e6).toFixed(6))+'<br>'+L('receiptMedianDrift',d/2e6)).join('<br>')+'</div>').join('')
 const notes=reviews(j).map(x=>'<article class="response"><em>'+stanceLabel(x.stance)+' · '+L('unreviewedTag')+'</em><p>'+esc(x.finding)+'</p><p>'+esc(x.method)+'</p>'+sourceLink(x.source)+'</article>').join('')
 openPanel('<em>'+esc(j.scope||t?.name)+' // '+stateLabel(j)+'</em><h2>'+esc(j.title)+'</h2><div class="tools"><button class="link" id="locate">'+L('studyLocate')+'</button>'+source+'</div><p class="small">'+L('studyIdLabel',esc(j.id))+'</p>'+discussion+description+'<div class="modalfoot"><button class="primary" id="test">'+L('studyBtnTest')+'</button><button class="secondary" id="oppose">'+L('studyBtnChallenge')+'</button></div><h3>'+L('studyReviewsHeading',reviews(j).length)+'</h3>'+(notes||'<p>'+L('studyNoReviews')+'</p>')+'<div class="tools"><button class="link" id="review">'+L('studyWriteReview')+'</button><button class="link" data-import>'+L('studyImportMat')+'</button></div><h3>'+L('studyReceiptsHeading',facts(j).length)+'</h3>'+(factsView||'<p>'+L('studyNoReceipts')+'</p>')+'<button class="link" id="proofGuide">'+L('studyProofGuide')+'</button><p class="small">'+L('studyProofFoot')+'</p>')
 $('#locate').hidden=!t;$('#locate').onclick=()=>{dialog.close();window.locateTarget(t.id)}
 $('#test').onclick=()=>guide(t,j,'test');$('#oppose').onclick=()=>guide(t,j,'challenge')
 $('#review').onclick=()=>edit(j);$('#proofGuide').onclick=()=>guide(t,j,'receipt')
}
const schemaBounds={
 study:{title:[6,90],prediction:[12,450],method:[12,600],falsifier:[12,400],source:[10,350]},
 review:{finding:[12,600],method:[12,600],source:[10,350]}
}
function getSchema(kind){
 const titles=L(kind==='study'?'schemaStudy':'schemaReview')
 return Object.fromEntries(Object.entries(schemaBounds[kind]).map(([k,[min,max]])=>[k,[titles[k],min,max]]))
}
function newStudy(t=null){
 openPanel('<em>GITHUB // '+esc(t?.name||'SETI SWARM')+'</em><h2>'+L('shareTitle')+'</h2><p>'+L('shareHint')+'</p>'+
  '<form id="proposal"><label>'+L('githubLabel')+
  '<input name="github" type="url" required maxlength="2048" autocomplete="url" spellcheck="false" placeholder="https://github.com/owner/repo"></label>'+
  '<label>'+L('summaryLabel')+'<textarea name="summary" required maxlength="4000" placeholder="'+L('summaryHint')+'"></textarea></label>'+
  '<p class="small">'+L(hosted?'githubNote':'shareNote')+'</p><p class="result bad" id="err" role="alert" hidden></p>'+
  '<div class="modalfoot"><button type="button" class="secondary" id="cancel">'+L('cancelBtn')+'</button>'+
  '<button class="primary" type="submit">'+L(hosted?'githubContinue':'shareAction')+'</button></div></form>')
 $('#cancel').onclick=()=>dialog.close()
 $('#proposal').onsubmit=e=>{
  e.preventDefault()
  submitPacket({kind:'study',...(t?{star:t.id}:{}),...Object.fromEntries(new FormData(e.target))})
 }
}
function edit(j,t){
 const kind=j?'review':'study', sc=getSchema(kind)
 openPanel('<em>'+(j?'REVIEW':'HYPOTHESIS')+' // '+esc(j?(j.scope||j.star):t?.name||L('guideAnyScope'))+'</em><h2>'+(j?L('editReviewTitle'):L('editStudyTitle'))+'</h2><p>'+(j?esc(j.title):L('editStudyHint'))+'</p><form id="proposal">'+(j?'<select name="stance" aria-label="'+L('stanceAria')+'"><option value="challenge">'+L('stanceChallenge')+'</option><option value="support">'+L('stanceSupport')+'</option><option value="unclear">'+L('stanceUnclear')+'</option></select>':t?'':'<label>'+L('scopeLabel')+'<input name="scope" required minlength="2" maxlength="105" placeholder="'+L('scopePlaceholder')+'"></label>')+
 Object.entries(sc).map(([key,[title,min,max]])=>'<label>'+title+(key==='source'||key==='title'?'<input type="'+(key==='source'?'url':'text')+'"':'<textarea')+' name="'+key+'" required minlength="'+min+'" maxlength="'+max+'" placeholder="'+(key==='source'?'https://':L('charRange',min,max))+'">'+(key==='source'||key==='title'?'':'</textarea>')+'</label>').join('')+'<p class="result bad" id="err" hidden></p><div class="modalfoot"><button type="button" class="secondary" id="cancel">'+L('cancelBtn')+'</button><button class="primary">'+(j?L('submitReviewBtn'):L('submitStudyBtn'))+'</button></div></form>')
 $('#cancel').onclick=()=>j?openStudy(j):dialog.close()
 $('#proposal').onsubmit=e=>{e.preventDefault();submitPacket({kind,...(j?{study:j.id}:t?{star:t.id}:{}),...Object.fromEntries(new FormData(e.target))})}
}
const need=(ok,msg)=>{if(!ok)throw Error(msg||L('errInvalid'))}
function checkCodeStudy(p){
 need(Object.keys(p).every(k=>['kind','github','summary','star'].includes(k)),L('errSchema'))
 if('star' in p)need(starFor(p.star),L('errStarMissing'))
 need(typeof p.github==='string',L('errGithub'))
 const raw=p.github.trim()
 const match=/^https:\/\/github\.com\/([^?#]+)(\?[^#]*)?(#.*)?$/i.exec(raw)
 need(match&&raw.length<=2048&&!/[\s\\\x00-\x1f\x7f]/.test(raw),L('errGithub'))
 const parts=match[1].replace(/\/+$/,'').split('/')
 const [owner,repo,...rest]=parts
 need(parts.length>=2&&/^[A-Za-z0-9-]+$/.test(owner)&&/^[A-Za-z0-9_.-]+$/.test(repo),L('errGithub'))
 need(!parts.some(s=>['','.','..'].includes(s.replace(/%2e/gi,'.'))),L('errGithub'))
 need(!rest.length||(rest.length>=2&&['tree','blob','commit'].includes(rest[0])),L('errGithub'))
 need(!match[2]||['?','?tab=readme-ov-file','?plain=1'].includes(match[2]),L('errGithub'))
 if(!rest.length)parts[1]=repo.replace(/\.git$/,'')
 need(!['','.','..'].includes(parts[1]),L('errGithub'))
 const github='https://github.com/'+parts.join('/')+(match[2]||'')+(match[3]||'')
 need(typeof p.summary==='string',L('errSummary'))
 const summary=p.summary.replace(/\r\n?/g,'\n').trim()
 need(summary&&[...summary].length<=4000&&!/[\x00-\x08\x0b-\x1f\x7f]/.test(summary),L('errSummary'))
 return {...p,kind:'study',github,summary}
}
const hash=async bytes=>new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array(bytes)))
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
async function validate(p){
 need(p&&typeof p==='object'&&!Array.isArray(p))
 if(('github' in p)&&(!('kind' in p)||p.kind==='study'))return checkCodeStudy(p)
 const allowed=p.kind==='receipt'?[...('band' in p?['band']:[]),'entries','facts','study']:p.kind==='study'?['scope' in p?'scope':'star',...Object.keys(schemaBounds.study)]:['stance','study',...Object.keys(schemaBounds.review)]
 need(['study','review','receipt'].includes(p.kind)&&JSON.stringify(Object.keys(p).sort())===JSON.stringify(['kind',...allowed].sort()),L('errSchema'))
 const j=studies().find(x=>x.id===p.study)
 if(p.kind!=='study')need(j,L('errMissingStudy'))
 if(p.kind==='receipt'){
  need(Array.isArray(p.entries)&&p.entries.length>=1&&p.entries.length<=6)
  const band=p.band??'L',meta=catalog.datasets[band]
  need(typeof band==='string'&&meta?.access==='csv',L('errUnknownBand'))
  const results=[],names=[]
  for(const entry of p.entries){
   need(Array.isArray(entry)&&entry.length===4)
   const [name,i,rows,path]=entry
   need(typeof name==='string'&&Number.isInteger(i)&&i>=0&&i<meta.sources&&Array.isArray(rows)&&rows.length<=100&&Array.isArray(path)&&path.length===meta.depth)
   names.push(name)
   let h=await hash([0,...new TextEncoder().encode(JSON.stringify([i,name,rows]))])
   for(let k=0;k<meta.depth;k++){
    const s=path[k];need(typeof s==='string'&&/^[a-f0-9]{64}$/.test(s))
    const side=s.match(/../g).map(x=>parseInt(x,16))
    h=await hash((i>>k)&1?[1,...side,...h]:[1,...h,...side])
   }
   need(hex(h)===meta.root,L('errMerkle'))
   const f=rows.map(r=>r[3]),d=rows.map(r=>r[4]).sort((a,b)=>a-b)
   results.push([name,[rows.length,new Set(rows.map(r=>r[1])).size,rows.reduce((s,r)=>s+r[2],0),Math.min(...f),Math.max(...f),d[Math.floor(d.length/2)]+d[Math.floor((d.length-1)/2)]]])
  }
  need(new Set(names).size===names.length&&(j.star?(names[0]===j.star&&names.slice(1).join()===names.slice(1).sort().join()):names.join()===names.slice().sort().join()),L('errTargets'))
  need(JSON.stringify(results)===JSON.stringify(p.facts),L('errStatsMismatch'))
  return {kind:'receipt',study:j.id,root:meta.root,band,facts:results}
 }
 if(j)need(['support','challenge','unclear'].includes(p.stance));else if('scope' in p){need(typeof p.scope==='string'&&p.scope.trim().length>=2&&p.scope.trim().length<=105,L('errScope'));p.scope=p.scope.trim()}else need(starFor(p.star),L('errStarMissing'))
 for(const [k,[title,min,max]] of Object.entries(getSchema(p.kind))){
  need(typeof p[k]==='string')
  p[k]=p[k].trim()
  need(p[k].length>=min&&p[k].length<=max,L('errLen',title,min,max))
 }
 need(/^https:\/\/[^\s]+$/.test(p.source)&&!new URL(p.source).username,L('errUrl'))
 return p
}
function dedup(p){
 if(p.github){
  const [owner,repo,...rest]=new URL(p.github).pathname.slice(1).split('/')
  return JSON.stringify(['github',owner.toLowerCase(),repo.toLowerCase(),rest,p.star,p.summary.normalize('NFKC').toLowerCase().replace(/\s/g,'')])
 }
 return JSON.stringify([p.kind,p.study||p.star||p.scope,p.band||'L',p.facts||(p.finding||p.prediction).normalize('NFKC').toLowerCase().replace(/\s/g,'')])
}
async function submitPacket(p){
 const err=$('#err')
 try{
  const record=await validate(p)
  if(hosted){publishOnGitHub(record,p);return}
  let saved,created
  if(online){
   const r=await fetch('/api/research',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p)})
   need(r.ok,L('errServerReject'))
   const data=await r.json();saved=data.record;created=data.created
   await syncResearch()
  }else{
   saved=items.find(x=>dedup(x)===dedup(record));created=!saved
   if(created){
    saved={...record,id:hex(crypto.getRandomValues(new Uint8Array(8)))}
    items.unshift(saved)
    try{localStorage.setItem(stateKey,JSON.stringify(items))}catch{memoryOnly=true}
    renderResearch()
   }
  }
  openStudy(saved.kind==='study'?displayStudy(saved):studies().find(x=>x.id===saved.study))
  box.insertAdjacentHTML('afterbegin','<div class="result">'+(created?(saved.kind==='receipt'?L('resReceiptSaved'):L('resStudySaved')):L('resDuplicate'))+(memoryOnly?L('resSessionSuffix'):'')+'</div>')
 }catch(e){if(err){err.hidden=false;err.textContent=e.message}else openPanel('<h2>'+L('submitFailedTitle')+'</h2><p>'+esc(e.message)+'</p>')}
}
function chooseFile(){$('#package').value='';$('#package').click()}
$('#package').onchange=async e=>{
 const f=e.target.files[0];if(!f)return
 try{
  need(f.size<=131072,L('errSize'))
  const packet=JSON.parse(await f.text())
  const v=await validate(packet)
  openPanel('<em>IMPORT // '+v.kind.toUpperCase()+'</em><h2>'+L('importTitle')+'</h2><p>'+(v.kind==='receipt'?L('importReceiptNote'):L('importOtherNote'))+'</p><pre>'+esc(JSON.stringify(v,null,2))+'</pre><p id="err" hidden class="result bad"></p><button class="primary" id="commit">'+L('importCommitBtn')+'</button>')
  $('#commit').onclick=()=>submitPacket(packet)
 }catch(e){openPanel('<h2>'+L('importFailTitle')+'</h2><p>'+esc(e.message)+'</p><button class="link" data-import>'+L('importRetryBtn')+'</button>')}
}
function browse(){filter='all';$('#query').value='';$$('#filters button').forEach(b=>b.classList.toggle('active',b.dataset.filter==='all'));renderResearch();$('#board').scrollIntoView()}
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!e.target.closest('header'))closeMenu()
 if(!b)return
 if(b.dataset.lang){window.i18n.setLang(b.dataset.lang);return}
 if(b.hasAttribute('data-guide'))guide()
 if(b.hasAttribute('data-import'))chooseFile()
 if(b.hasAttribute('data-board'))browse()
 if(b.hasAttribute('data-new'))newStudy()
 if(b.dataset.study)openStudy(studies().find(s=>s.id===b.dataset.study))
 if(b.dataset.filter){filter=b.dataset.filter;$$('#filters button').forEach(el=>el.classList.toggle('active',el===b));renderResearch()}
})
$('#query').oninput=renderResearch
$('#import').onclick=chooseFile
$('#attach').onclick=()=>studies().length?chooseFile():openPanel('<h2>'+L('attachNeedStudyTitle')+'</h2><p>'+L('attachNeedStudyBody')+'</p><button class="primary" data-new>'+L('attachNeedStudyBtn')+'</button>')
$('#explore').onclick=()=>guide()
$('#propose').onclick=()=>newStudy()
$('#challenge').onclick=browse
window.addEventListener('langchange',()=>{
 syncSoundLabel()
 renderShelf(shelfType)
 renderHashes()
 renderResearch()
})
