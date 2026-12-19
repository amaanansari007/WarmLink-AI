let batch=null;
const stages=['Ready','Assigned','Picked up','In transit','Delivered'];
function makeId(prefix){return prefix+'-'+Date.now().toString(36).toUpperCase()+'-'+Math.random().toString(36).slice(2,6).toUpperCase()}
function newBatch(){
 if(!current||!sum(current.allocation)||batch)return;
 const {rows,s,allocation:a}=current;
 batch={id:makeId('WL'),date:new Date().toLocaleString(),snapshot:JSON.stringify([rows,s,a]),
 jobs:a.map((count,i)=>({name:rows[i].name,count,step:0,who:'',history:[]})).filter(x=>x.count)};
 recordBatch();
}
function recordBatch(){
 try{sessionStorage.setItem('wl.batch',JSON.stringify(batch))}catch{}
 refreshJobs();
}
function restoreBatch(){
 if(!current)return;
 const {rows,s,allocation:a}=current;
 const signature=JSON.stringify([rows,s,a]);
 try{
  const b=JSON.parse(sessionStorage.getItem('wl.batch')||'null');
  if(b&&b.snapshot===signature&&Array.isArray(b.jobs)&&b.jobs.every(x=>integer(x.step,0,4)&&Array.isArray(x.history)))batch=b;
  else{batch=null;sessionStorage.removeItem('wl.batch')}
 }catch{if(batch?.snapshot!==signature)batch=null}
 if(batch){
  approve.disabled=true;approve.textContent='Delivery preview ready ✓';
  $('status').textContent=current?.confirmedId?'Saved to AWS':'Local preview';
  $('sheetState').textContent=$('sheetState').textContent.replace('Preview','Confirmed locally · Simulated deliveries');
 }
 refreshJobs();
}
function refreshJobs(){
 const box=$('jobs');box.replaceChildren();
 $('planID').textContent=batch?batch.id+' · '+batch.date:'Draft · Preview delivery creates a local ID';
 $('boardLink').hidden=!batch;
 if(!batch){box.textContent='Choose Preview delivery in Planner to simulate assignments.';return}
 const done=batch.jobs.filter(j=>j.step===4).length;
 box.append(el('h3',batch.id+' · '+done+' of '+batch.jobs.length+' delivered'));
 batch.jobs.forEach((j,i)=>{
  const c=el('div',null,'job'),meta=el('div'),controls=el('div',null,'flex');
  meta.append(el('h3',j.name+' · '+j.count+' blankets'),el('p',stages[j.step]+(j.who?' · '+j.who:''),'tagline'));
  if(j.history.length){
   const d=el('details');d.append(el('summary','Activity'));
   j.history.forEach(x=>d.append(el('p',x)));meta.append(d);
  }
  const update=(step,description)=>{
   if(!batch||batch.jobs[i]!==j)return;
   j.step=step;j.history.push(new Date().toLocaleString()+' · '+description);recordBatch();
  };
  if(!j.step){
   const select=el('select');select.setAttribute('aria-label','Volunteer for '+j.name);
   for(const label of ['Select volunteer','Volunteer A','Volunteer B','Volunteer C','Volunteer D'])select.append(el('option',label));
   const assign=action('Assign',()=>{if(select.selectedIndex>0){j.who=select.value;update(1,'Assigned to '+j.who)}});
   assign.disabled=true;select.onchange=()=>assign.disabled=select.selectedIndex===0;
   controls.append(select,assign);
  }else if(j.step<4){
   controls.append(action(['','Mark picked up','Start trip','Mark delivered'][j.step],()=>update(j.step+1,stages[j.step+1])));
   controls.append(action('Report issue',()=>{
    const reason=window.prompt('What blocked the delivery? Use sample data only.');
    if(reason?.trim()){j.who='';update(0,'Returned to queue · '+reason.trim().slice(0,120))}
   }));
  }else controls.append(el('strong','✓ Delivered'));
  c.append(meta,controls);box.append(c);
 });
}
function impactStats(){
 const root=$('stats');root.replaceChildren();
 if(!current){root.textContent='Finish a valid plan first.';return}
 const {rows,s,allocation:a}=current,t=statistics(rows,a);
 const delivered=batch?sum(batch.jobs.filter(j=>j.step===4).map(j=>j.count)):0;
 tiles(root,[['Shelters reached',t.reach+' / '+rows.length,'At least one proposed blanket'],['Fully covered',t.full,'All requested blankets planned'],['Planned',t.used,t.short+' blankets missing'],['Delivered',delivered,'Simulated completions in this plan']]);
 const base=statistics(rows,coldestFirst(rows,s));
 root.append(el('p','Reach changes from '+pct(base.reach,rows.length)+' with coldest first to '+pct(t.reach,rows.length)+' with WarmLink. Both propose '+t.used+' blankets.','tip'));
 const src=$('sources');
 src.replaceChildren(el('h3','Contribution sources'));
 sources(src);
}
function sources(parent){
 const total=sum(log.map(x=>x.count));
 if(!total){parent.append(el('p','Record a donation to see its source here.'));return}
 const counts=new Map();
 log.forEach(x=>counts.set(x.source,(counts.get(x.source)||0)+x.count));
 for(const [name,n] of counts)parent.append(meter(name,n,total));
}
function donationDashboard(){
 const root=$('giftStats');root.replaceChildren();
 const total=sum(log.map(x=>x.count));
 tiles(root,[['Donated',total,'Blankets in the log'],['Contributions',log.length,'Recorded on this device'],['In stock',stock.value||'—','Includes starting stock and edits']]);
 sources(root);
}
function escapeCell(v){
 let value=String(v);
 if(/^[\s]*[=+@-]/.test(value)&&typeof v!=='number')value="'"+value;
 return '"'+value.replaceAll('"','""')+'"';
}
function download(name,records){
 const csv='\uFEFF'+records.map(r=>r.map(escapeCell).join(',')).join('\r\n');
 const link=el('a');link.download=name;
 link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}
function receiptRows(x){return [x.id,x.time,x.source,x.count,x.before,x.before+x.count,x.impact||'Pending']}
const receiptFields=['Simulation ID','Time','Source','Added','Stock before','Stock after','Original plan change'];
function showReceipt(x){
 const box=$('slipInfo');box.replaceChildren();
 receiptRows(x).forEach((v,i)=>box.append(el('p',receiptFields[i]+' · '+v)));
 box.append(el('p','Local exercise only. No goods were collected.','muted'));
 $('downloadSlip').onclick=()=>download('WarmLink-receipt.csv',[receiptFields,receiptRows(x)]);
 $('slip').showModal();
}
$('exitSlip').onclick=()=>$('slip').close();
$('giftCSV').onclick=()=>download('WarmLink-donations.csv',[receiptFields,...log.map(receiptRows)]);
$('planCSV').onclick=()=>{
 if(!current)return;
 download('WarmLink-plan.csv',[['Plan','Created','Coordinator','Shelter','Low C','Requested','Proposed','Shortage','Simulated status','Volunteer'],
 ...current.rows.map((r,i)=>{
  const j=batch?.jobs.find(x=>x.name===r.name);
  return [batch?.id||'Preview',batch?.date||'', $('coordinator').value,r.name,r.temp,r.need,current.allocation[i],r.need-current.allocation[i],j?stages[j.step]:'Unassigned',j?.who||''];
 })]);
};
$('giftSearch').oninput=()=>renderGifts();
