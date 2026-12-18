// Drafts stay local. Shared saves require an explicit action.
const key='warmLink.demo.v5';
let savedRaw=null, pendingGift=null;
const integer=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi;
function validDraft(d){
 return d && integer(d.stock,0,10000) && Array.isArray(d.rows) && integer(d.rows.length,1,30) &&
 d.rows.every(r=>r&&typeof r.name==='string'&&r.name.trim()&&r.name.length<=36&&integer(r.need,1,10000)&&integer(r.temp,-50,50)) &&
 Array.isArray(d.log)&&d.log.every(x=>x&&integer(x.count,1,10000)&&integer(x.before,0,10000-x.count)&&typeof x.source==='string'&&typeof x.time==='string');
}
function storageNote(text,error=false){
 $('storageNote').textContent=text;
 $('storageNote').className=error?'error':'muted';
}
function saveDraft(){
 const draft={stock:stock.valueAsNumber,rows:readRows(),links:cards().map(c=>c.cloudRow||null),log,nights:cards().map(c=>c.querySelectorAll("input")[2].dataset.night||null)};
 if(!validDraft(draft)){storageNote('Complete the fields to save this draft.',true);return}
 try{
  if(localStorage.getItem(key)!==savedRaw){
   storageNote('This plan changed in another tab. Refresh to load that copy. Current edits are unsaved.',true);return;
  }
  const text=JSON.stringify(draft);
  localStorage.setItem(key,text);
  savedRaw=text;
  storageNote('✓ Saved in this browser');
 }catch{storageNote('Browser storage unavailable. Your changes will reset on refresh.',true)}
}
function loadDraft(){
 let d;
 try{
  savedRaw=localStorage.getItem(key);
  if(savedRaw)d=JSON.parse(savedRaw);
 }catch{}
 if(!validDraft(d)){example();return}
 entries.replaceChildren();serial=0;
 stock.value=d.stock;
 d.rows.forEach(r=>{addRow(r.need,r.temp).value=r.name});
 if(onStage && Array.isArray(d.links))cards().forEach((c,i)=>{if(validCloudRow(d.links[i]))c.cloudRow=d.links[i]});
 if(Array.isArray(d.nights))cards().forEach((c,i)=>{
  const day=d.nights[i];if(typeof day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(day))tagForecast(c,day);
 });
 log=d.log;checkNames();
 renderGifts();
 form.requestSubmit();
}
function requestDialog(){
 if(cards().length>=30)return;
 $('requestForm').reset();
 $('requestWarning').textContent='';
 $('requestDialog').showModal();
}
$('openRequest').onclick=requestDialog;
$('add').onclick=requestDialog;
$('cancelRequest').onclick=()=>$('requestDialog').close();
$('requestForm').onsubmit=e=>{
 e.preventDefault();
 const name=$('shelterName').value.trim(),qty=$('shelterNeed').valueAsNumber,temp=$('shelterTemp').valueAsNumber;
 if(!name||readRows().some(r=>r.name.toLowerCase()===name.toLowerCase())){
  $('requestWarning').textContent='Enter a different name. Each shelter needs a unique name.';return
 }
 if(cards().length>=30||!integer(qty,1,10000)||!integer(temp,-50,50))return;
 addRow(qty,temp).value=name;checkNames();
 $('requestDialog').close();
 page('workspace');
 pendingGift=null;
 if(form.checkValidity()){
  form.requestSubmit();
  $('receipt').textContent=name+' added. The plan now includes '+qty+' more requested blankets.';
  $('readout').hidden=false;
 }else{changed();form.reportValidity()}
};
function giftImpact(rows,s,allocation){
 const gift=pendingGift;
 pendingGift=null;
 if(!gift||s!==gift.after||JSON.stringify(rows)!==gift.rows)return;
 const gains=allocation.map((n,i)=>({name:rows[i].name,count:n-gift.old[i]})).filter(x=>x.count>0);
 const extra=gift.count-sum(gains.map(g=>g.count));
 const parts=gains.map(g=>g.name+' +'+g.count);
 if(extra)parts.push('Reserve +'+extra);
 const summary=parts.join('  ·  ');
 $('impactText').textContent=summary;
 $('impactTitle').textContent='Where the last '+gift.count+' extra '+(gift.count===1?'blanket goes':'blankets go');
 $('impact').hidden=false;
 if(log.length)log[log.length-1].impact=summary;
 renderGifts();
 saveDraft();
}


loadDraft();

page(location.hash.slice(1),false);
