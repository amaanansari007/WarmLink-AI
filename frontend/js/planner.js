
const $=id=>document.getElementById(id);
const entries=$('entries'),stock=$('stock'),approve=$('confirm'),form=$('planner');
let revision=0,serial=0;
const cards=()=>Array.from(entries.children);

function readRows(){
 return cards().map(card=>{
  const [name,need,temp]=card.querySelectorAll('input');
  return {name:name.value.trim()||'Shelter',need:need.valueAsNumber,temp:temp.valueAsNumber};
 });
}
function notice(text,error=false){
 $('message').textContent=text;
 $('message').className=error?'error':'';
}
let flight=null;
function stopFlight(){
 if(flight){
  clearTimeout(flight.slow);clearTimeout(flight.limit);
  flight.controller.abort();flight=null;
 }
 $('connection').hidden=true;
 $('retry').hidden=true;
}
$('retry').onclick=()=>{
 if(!form.checkValidity()){page('workspace');form.reportValidity();return}
 form.requestSubmit();
};
function invalidate(){
 stopFlight();
 $('impact').hidden=true;
 clearTimeout(recalc);
 revision++;
 const rows=readRows(),total=sum(rows.map(r=>r.need)),s=stock.valueAsNumber;
 const valid=Number.isInteger(s)&&s>=0&&s<=10000;
 const demandOK=rows.every(r=>Number.isInteger(r.need)&&r.need>=1&&r.need<=10000);
 $('available').textContent=valid?s:'—';
 $('demand').textContent=demandOK?total:'—';
 $('gap').textContent=valid&&demandOK?Math.max(0,total-s):'—';
 $('coverage').textContent=valid&&demandOK?(Math.floor(1000*Math.min(s,total)/total)/10)+'%':'—';
 $('openRequest').disabled=$('add').disabled=rows.length>=30;
 $('donate').disabled=!valid||s>=10000;
 approve.disabled=true;
 approve.textContent='Confirm & view plan';
 cards().forEach(c=>{


  c.querySelector('button').disabled=rows.length===1;
 });
 $('compare').textContent='Calculate to compare all three methods.';
 $('chart').replaceChildren();
 $('sheet').replaceChildren();
 $('insight').hidden=true;$('decision').hidden=true;
 $('print').disabled=true;
 $('sheetState').textContent='Calculate a plan before printing.';
 $('status').textContent='Editing';
 $('subtitle').textContent=rows.length+' shelter'+(rows.length===1?'':'s')+' · '+(valid?s:'—')+' blankets available · Simulation';
 clearOverview();
 batch=null;refreshJobs();$('planCSV').disabled=true;
 for(const k of ['places','stats','sources'])$(k).replaceChildren();
 donationDashboard();$('newPlace').disabled=rows.length>=30;
 notice('Inputs changed. Calculate again to update the plan.');
}
function addRow(need=20,temp=5){
 const card=document.createElement('div');
 card.className='entry';
 card.innerHTML='<label><span>Shelter name</span><input required maxlength="36"></label><label><span>Blankets</span><input type="number" min="1" max="10000" required></label><label><span>Low (°C)</span><input type="number" min="-50" max="50" required></label><button type="button" aria-label="Remove shelter" title="Remove shelter">×</button>';
 card.append(el('small','','wxTag'));
 const fields=card.querySelectorAll('input');
 fields[2].oninput=()=>tagForecast(card,'');
 fields[0].value='Shelter '+(serial<26?String.fromCharCode(65+serial):serial+1);
 serial++;
 fields[1].value=need;
 fields[2].value=temp;
 card.querySelector('button').onclick=()=>{if(window.confirm("Remove "+fields[0].value+" from this plan?")){card.remove();changed()}};
 entries.append(card);
 return fields[0];
}
function receipt(){
 const last=log[log.length-1];
 $('readout').hidden=!last;
 if(last)$('receipt').textContent='Added '+last.count+' blankets. Stock changed from '+last.before+' to '+(last.before+last.count)+'.';
}
function previewGift(){
 const value=$('amount').valueAsNumber;
 const next=stock.valueAsNumber+value;
 let hint='Choose a quantity or enter a whole number.';
 if(value>0&&Number.isInteger(value)&&next<=10000){
  const demand=sum(readRows().map(r=>r.need));
  hint='New stock: '+next+' blankets.';
  if(form.checkValidity())hint+=demand>next?' Still needed: '+(demand-next)+'.':' All requests covered. Extra blankets: '+(next-demand)+'.';
 }else if(next>10000)hint='Add up to '+(10000-stock.valueAsNumber)+' blankets.';
 $('giftHint').textContent=hint;
 document.querySelectorAll('[data-qty]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.qty===value)));
}
function preferences(){
 for(const [id,key,on,off] of [['zoom','big','Standard text','Larger text'],['theme','dark','Light mode','Dark mode']]){
  const button=$(id);
  function apply(enabled){
   document.documentElement.classList.toggle(key,enabled);
   button.textContent=enabled?on:off;
   button.setAttribute('aria-label',button.textContent);
   button.setAttribute('aria-pressed',String(enabled));
  }
  let value=false;
  try{value=localStorage.getItem('warmlink.'+key)==='1'}catch{}
  apply(value);
  button.onclick=()=>{
   value=!value;
   apply(value);
   try{localStorage.setItem('warmlink.'+key,value?'1':'0')}catch{}
  };
 }
}
let recalc;
function checkNames(){
 const inputs=cards().map(c=>c.querySelectorAll('input')[0]);
 const names=inputs.map(n=>n.value.trim().toLowerCase());
 inputs.forEach((n,i)=>n.setCustomValidity(!names[i]||names.indexOf(names[i])!==i?'Enter a unique shelter name.':''));
}
function changed(){
 checkNames();
 pendingGift=null;
 invalidate();
 $('readout').hidden=true;
 if(form.checkValidity()){
  saveDraft();notice('Updating your plan…');
  recalc=setTimeout(()=>form.requestSubmit(),450);
 }else{
  storageNote('Invalid fields. Last valid draft kept.',true);notice('Use unique shelter names. Use whole numbers for blankets and temperatures.',true);
 }
}

function showPlan(rows,s,allocation){
 const given=sum(allocation),total=sum(rows.map(r=>r.need));
 const baseline=coldestFirst(rows,s);
 const sheet=$('sheet');
 const nights=cards().map(c=>c.querySelectorAll('input')[2].dataset.night);
 sheet.innerHTML='<table><thead><tr><th>Shelter</th><th>Low temp.</th><th>Requested</th><th>Blankets to send</th></tr></thead><tbody></tbody></table>';
 rows.forEach((r,i)=>{
  const block=document.createElement('div');
  block.className='chartrow';
  block.innerHTML='<div class="line"><strong></strong><span></span></div><div class="track"><i></i></div>';
  block.querySelector('strong').textContent=r.name;
  block.querySelector('span').textContent=allocation[i]+' of '+r.need;
  block.querySelector('i').style.width=(100*allocation[i]/r.need)+'%';
  const why=action('Why this amount?',()=>explain(i));why.className='plain';block.append(why);
  $('chart').append(block);
  const tr=sheet.querySelector('tbody').insertRow();
  [r.name,r.temp+' °C'+(nights[i]?' · Open-Meteo, Kanpur '+nights[i]:''),r.need,allocation[i]].forEach((v,j)=>{
    const td=tr.insertCell();
    td.textContent=v;
    td.dataset.label=['Shelter','Low','Requested','Send'][j];
  });
 });
 $('status').textContent='Preview';
 $('sheetState').textContent='Preview · '+given+' blankets planned · '+(total-given)+' still needed · '+(s-given)+' in reserve';
 $('print').disabled=false;
 $('insight').hidden=false;
 const reached=allocation.filter(n=>n>0).length;
 const baseReached=baseline.filter(n=>n>0).length;
 $('insight').textContent='WarmLink reaches '+reached+' of '+rows.length+' shelters. The coldest-first method reaches '+baseReached+' of '+rows.length+'.';
 $('coverage').textContent=(Math.floor(1000*given/total)/10)+'%';
 const missed=rows.filter((r,i)=>allocation[i]>0&&baseline[i]===0);
 $('decision').hidden=false;
 $('headline').textContent=given+' blankets reach '+reached+' of '+rows.length+' shelters with WarmLink and '+baseReached+' with coldest first.';
 const biggest=rows.map((r,i)=>({name:r.name,gap:r.need-allocation[i]})).sort((a,b)=>b.gap-a.gap)[0];
 $('trade').textContent=(missed.length===1?missed[0].name+' would otherwise receive none. ':'')+
  (biggest.gap?'Largest remaining gap · '+biggest.name+' needs '+biggest.gap+' more.':'All requests are covered.');
 compareInto($('compare'),rows,s,allocation);
 notice(given+' allocated · '+(total-given)+' still needed · '+(s-given)+' in reserve');
 approve.disabled=given===0;
 current={rows,s,allocation};
 restoreBatch();$('planCSV').disabled=false;
 if(view==='directory')directory();
 if(view==='analytics')impactStats();
 if(view==='lab'&&trialBase===null)loadScenario();
 renderNetwork();
 if(!document.documentElement.classList.contains('paused'))document.querySelectorAll('.metric b').forEach(el=>el.animate?.([{opacity:.55},{opacity:1}],{duration:300}));

}
async function calculate(e){
 e.preventDefault();
 invalidate();
 saveDraft();
 const id=revision,rows=readRows(),s=stock.valueAsNumber;
 notice('Updating blanket distribution…');
 $('status').textContent='Calculating';
 $('locations').textContent='Checking how many blankets each shelter will receive…';
 const job={controller:new AbortController()};
 flight=job;
 job.slow=setTimeout(()=>{
  if(flight!==job)return;
  $('connection').className='busy';
  $('connectionText').textContent='Calculating the distribution. You can keep editing.';
  $('connection').hidden=false;
 },350);
 job.limit=setTimeout(()=>job.controller.abort(),10000);
 try{
  const response=await fetch('/plan',{signal:job.controller.signal,method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({stock:s,requests:rows.map(({need,temp})=>({need,temp}))})});
  if(!response.ok)throw Error('Request failed');
  const {allocation}=await response.json();
  if(id!==revision)return;
  if(!Array.isArray(allocation)||allocation.length!==rows.length||
   allocation.some((v,i)=>!Number.isInteger(v)||v<0||v>rows[i].need)||
   sum(allocation)!==Math.min(s,sum(rows.map(r=>r.need))))throw Error('Invalid allocation');
  showPlan(rows,s,allocation);giftImpact(rows,s,allocation);
  if(e.submitter && window.innerWidth<=1150) $("result").scrollIntoView({block:"start"});
 }catch(error){
  if(id!==revision)return;
  const problem=job.controller.signal.aborted?'The planner took longer than 10 seconds.':
   error.message==='Invalid allocation'?'The server returned an incomplete plan.':
   error.message==='Request failed'?'The server could not process these requests.':'The planner could not reach the server.';
  $('status').textContent='Plan unavailable';
  $('connectionText').textContent=problem+' Check the Python server and retry. Your entries are still here.';
  $('connection').className='failed';
  $('connection').hidden=false;
  $('retry').hidden=false;
  $('locations').textContent='Waiting for a valid plan.';
  notice('Retry the calculation using the button above.',true);
 }finally{
  clearTimeout(job.slow);clearTimeout(job.limit);
  if(flight===job){
   flight=null;
   if($('retry').hidden)$('connection').hidden=true;
  }
 }
}
form.oninput=changed;
form.onsubmit=calculate;

$('cancel').onclick=()=>$('donation').close();
$('amountForm').onsubmit=e=>{
 e.preventDefault();
 $('donation').close();
 contribute($('amount').valueAsNumber);
};
approve.onclick=()=>{
 if(!current||approve.disabled)return;newBatch();
 approve.disabled=true;
 approve.textContent='Plan confirmed ✓';
 $('status').textContent='Confirmed';
 $('sheetState').textContent=$('sheetState').textContent.replace('Preview','Confirmed plan');
 page('manifest');
};
let sortMode='all',current=null,log=[],view='home';
const gifts=()=>['giveHome','giveLog','quickGive'].forEach(id=>$(id).disabled=$('donate').disabled);
function clearOverview(){
 current=null;
 gifts();
 $('locations').textContent='Complete all request fields in Planner to see the distribution.';
 $('intro').textContent='Review the blanket supply and shelter requests for tonight.';
 $('goal').textContent='Awaiting calculation';
 $('percent').textContent='';
 $('meter').querySelector('i').style.width='0';
 $('homeError').textContent='';
}
function renderNetwork(){
 if(!current)return;
 const {rows,s,allocation}=current;
 const total=sum(rows.map(r=>r.need)),used=sum(allocation),gap=total-used;
 $('intro').textContent=gap?
  'We have '+s+' of the '+total+' blankets requested across '+rows.length+' '+(rows.length===1?'shelter':'shelters')+'. Help cover the last '+gap+'.':
  'Every request is covered. '+used+' blankets are allocated and '+(s-used)+' remain in reserve.';
 $('goal').textContent=used+' of '+total+' blankets allocated';
 $('percent').textContent=$('coverage').textContent;
 $('meter').querySelector('i').style.width=100*used/total+'%';
 $('quickGive').disabled=s>9990;
 const order=rows.map((r,i)=>({...r,i,short:r.need-allocation[i]}));
 if(sortMode==='cold')order.sort((a,b)=>a.temp-b.temp);
 if(sortMode==='gap')order.sort((a,b)=>b.short-a.short);
 $('locations').replaceChildren();
 for(const r of order){
  const i=r.i,card=document.createElement('article');
  card.className='shelter';
  const g=i%3;
  const [bg,wall,roof]=[['#f6dcc4','#e47854','#913f2d'],['#d2e7e4','#478887','#0d4448'],['#d9dfef','#7887af','#414669']][g];
  const outline=['M100 61L154 19L209 61','M100 60V42H211V60','M96 65L130 28L165 65L194 34L225 65'][g];
  card.innerHTML='<div class="building" style="--tint:'+bg+'"><svg viewBox="0 0 300 120" aria-hidden="true"><circle cx="191" cy="46" r="36" fill="#fff5d7"/><path d="M0 119Q100 48 300 91V120" fill="'+wall+'" opacity=".28"/><path d="M63 110L78 67L94 110M218 108L242 26L266 108M249 108L270 56L291 108" fill="'+roof+'"/><path d="M104 112V59H208V112Z" fill="'+wall+'"/><path d="'+outline+'" fill="'+roof+'" stroke="'+roof+'" stroke-width="8" stroke-linejoin="round"/><path d="M115 73H131V89H115ZM181 73H197V89H181Z" fill="#ffe9a4"/><path d="M145 109V74H166V109" fill="'+roof+'"/><path d="M0 120Q60 95 161 108T300 102V120" fill="#fffaf2"/></svg><strong></strong></div><div class="info"><h3></h3><div class="line"><span></span><b></b></div><div class="track"><i></i></div><button class="plain">Edit request &nbsp; ↗</button></div>';
  card.querySelector('strong').textContent=r.temp+' °C';
  card.querySelector('h3').textContent=r.name;
  card.querySelector('span').textContent=allocation[i]+' of '+r.need+' planned';
  card.querySelector('b').textContent=r.short?r.short+' still needed':'Covered';
  card.querySelector('i').style.width=100*allocation[i]/r.need+'%';
  card.querySelector('button').onclick=()=>{page('workspace');cards()[i].querySelectorAll('input')[1].focus()};
  const info=card.querySelector('.info'),links=el('div',null,'cardLinks'),why=action('Why this amount?',()=>explain(i));
  why.className='plain';links.append(card.querySelector('button'),why);
  info.append(badge(allocation[i],r),links);
  if(allocation[i]/r.need<.6)card.classList.add('low');
  $('locations').append(card);
 }
}
function renderGifts(){
 donationDashboard();$('giftCSV').disabled=!log.length;
 log.forEach((x,i)=>{if(!x.id)x.id='G-'+String(i+1).padStart(4,'0')});
 $('giftTotal').textContent=sum(log.map(x=>x.count))+' blankets contributed in '+log.length+' '+(log.length===1?'entry':'entries')+'.';
 $('history').replaceChildren();
 if(!log.length){$('history').textContent='No contributions yet. Use Record donation to add your first entry.';return}
 const ol=document.createElement('ol');
 log.slice().reverse().forEach(x=>{
  if(![x.id,x.time,x.source].join(' ').toLowerCase().includes($('giftSearch').value.trim().toLowerCase()))return;
  const li=document.createElement('li');
  li.innerHTML='<div><b></b><br><time></time></div><strong></strong><span></span>';
  li.querySelector('b').textContent=x.source;
  li.querySelector('time').textContent=x.time;
  li.querySelector('strong').textContent='+'+x.count+' blankets';
  li.querySelector('span').textContent='Stock '+x.before+' → '+(x.before+x.count);
  if(typeof x.impact==='string'){
   const delta=document.createElement('div');
   delta.className='delta';delta.textContent='Plan change · '+x.impact;li.append(delta);
  }
  li.append(action('Receipt · '+x.id,()=>showReceipt(x)));
  li.children[li.children.length-1].className="plain";ol.append(li);
 });
 $('history').append(ol.children.length?ol:el('p','No matching entries. Clear the search to show all.'));
}
function openGift(){
 if($('donate').disabled)return;
 if(!form.checkValidity()){page('workspace');form.reportValidity();return}
 $('amount').max=10000-stock.valueAsNumber;
 $('amountForm').reset();$('amount').value='';$('giftTag').value='Individual';
 previewGift(); $('donation').showModal();
}
function contribute(count){
 if(!form.checkValidity()){page('workspace');form.reportValidity();return}
 const before=stock.valueAsNumber;
 if(!Number.isInteger(count)||count<1||!Number.isInteger(before)||before<0||before+count>10000)return;
 pendingGift=current?{rows:JSON.stringify(current.rows),old:current.allocation,count,after:before+count}:null;
 log.push({id:makeId("G"),count,before,source:$('giftTag').value,time:new Date().toLocaleString([],{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})});
 stock.value=before+count;
 renderGifts();
 receipt();
 invalidate();
 if(form.checkValidity())form.requestSubmit();
 else {page('workspace');form.reportValidity()}
}
for(const id of ['giveHome','giveLog','donate'])$(id).onclick=openGift;
$('quickGive').onclick=()=>{$('giftTag').value='Community group';contribute(10)};
document.querySelectorAll('[data-qty]').forEach(b=>b.onclick=()=>{$('amount').value=b.dataset.qty;previewGift()});
document.querySelectorAll('[data-sort]').forEach(b=>b.onclick=()=>{
 sortMode=b.dataset.sort;
 document.querySelectorAll('[data-sort]').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));
 renderNetwork();
});
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>page(b.dataset.go));
const tabs=['home','workspace','comparison','manifest','gifts','lab','dispatch','analytics','directory'];
function toggleMenu(open){
 $('menuButton').setAttribute('aria-expanded',String(open));
 $('menuButton').lastChild.nodeValue=open?'Close':'Menu';
}
$('menuButton').onclick=()=>toggleMenu($('menuButton').getAttribute('aria-expanded')!=='true');
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&$('menuButton').getAttribute('aria-expanded')==='true'&&!document.querySelector('dialog[open]')){
  toggleMenu(false);$('menuButton').focus();
 }
});
function setTotals(open){
 $('summaryToggle').setAttribute('aria-expanded',String(open));
 $('summaryToggle').textContent=open?'Hide totals':'Show totals';
 $('metrics').classList.toggle('folded',!open);
}
$('summaryToggle').onclick=()=>setTotals($('summaryToggle').getAttribute('aria-expanded')!=='true');
function page(id,save=true){
 if(!tabs.includes(id))id='home';
 if($('guide').open)$('guide').close();
 $('readout').hidden=true;$('impact').hidden=true;
 view=id;
 toggleMenu(false);
 $('sectionLabel').textContent=({home:'Overview',workspace:'Planner',directory:'Shelters',gifts:'Donations',lab:'What if?',comparison:'Compare',dispatch:'Deliveries',analytics:'Impact',manifest:'Plan sheet'})[id];
 $('summaryToggle').hidden=id==='lab'||id==='home';
 setTotals(id==='home');
 for(const name of tabs)$(name).hidden=name!==id;
 $('network').hidden=id!=='home';$('metrics').hidden=id==='lab';
 if(id==='directory')directory();
 if(id==='analytics')impactStats();
 if(id==='dispatch')refreshJobs();
 if(id==='lab'&&trialBase===null)loadScenario();
 document.querySelectorAll('[data-page]').forEach(b=>{
  b.classList.toggle('selected',b.dataset.page===id);

  b.setAttribute('aria-pressed',String(b.dataset.page===id));
 });
 if(save&&location.hash!=='#'+id)history.pushState(null,'','#'+id);
 window.scrollTo(0,0);
 if(save){$(id).tabIndex=-1;$(id).focus({preventScroll:true})}
}
window.addEventListener('popstate',()=>page(location.hash.slice(1),false));
function setupMotion(){
 const flakes=$('flakes');
 for(let i=0;i<64;i++){
  const flake=document.createElement('i'),size=1+Math.random()*4;
  flake.style.cssText='left:'+(29+Math.random()*75)+'%;width:'+size+'px;height:'+size+'px;animation-duration:'+(9+Math.random()*14)+'s;animation-delay:-'+(Math.random()*18)+'s';
  flakes.append(flake);
 }
 function pause(value){
  document.documentElement.classList.toggle('paused',value);
  $('motion').textContent=value?'▶':'Ⅱ';
  $('motion').title=value?'Play animation':'Pause animation';
  $('motion').setAttribute('aria-label',$('motion').title);
 }
 pause(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
 $('motion').onclick=()=>pause(!document.documentElement.classList.contains('paused'));
}
$('print').onclick=()=>window.print();
$('help').onclick=()=>$('guide').showModal();
$('closeGuide').onclick=()=>$('guide').close();
$('amount').oninput=previewGift;
$('dismiss').onclick=()=>$('readout').hidden=true;
preferences();
document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>page(b.dataset.page));
document.querySelectorAll('.back').forEach(b=>b.onclick=()=>page('workspace'));
function example(){
 trialBase=null;$('giftSearch').value='';$('coordinator').value='';
 try{sessionStorage.removeItem('wl.batch')}catch{}
 pendingGift=null;
 entries.replaceChildren();
 serial=0;
 log=[];renderGifts();receipt();
 stock.value=100;
 addRow(80,3);addRow(50,6);addRow(30,8);
 form.requestSubmit();
}
$('reset').onclick=()=>{if(window.confirm('Restore the three starting shelters and 100 blankets? This will erase your saved requests and donation history.'))example()};
