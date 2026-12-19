// Same-origin deployment. A local draft never contacts production.
const onStage=/^\/Prod(?:\/|$)/.test(location.pathname||'');
const apiPath=name=>(onStage?'/Prod/':'/')+name;
const cloudBody=$('cloudBody'),cloudBox=$('cloudBox'),cloudMessage=$('cloudMessage');
let cloudBusy=false,cloudView=0;
const hasText=v=>typeof v==='string'&&!!v.trim();
const validCloudRow=r=>r&&hasText(r.request_id)&&hasText(r.shelter_id)&&hasText(r.shelter_name)&&r.shelter_name.length<=36&&integer(r.need,1,10000)&&integer(r.temp,-50,50);
const matchesRow=(r,v)=>validCloudRow(r)&&r.shelter_name===v.name&&r.need===v.need&&r.temp===v.temp;
const rowCaption=r=>r.shelter_name+' · '+r.need+' requested · '+r.temp+' °C';
function cloudStart(title){
 $('cloudTitle').textContent=title;cloudBody.replaceChildren();cloudMessage.textContent='';
 if(!cloudBox.open)cloudBox.showModal();
 cloudBox.scrollTop=0;
 return ++cloudView;
}
async function sharedAPI(route,payload){
 if(!onStage)throw Error('Open the deployed site to access shared plans.');
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),15000);
 try{
  const options={signal:ctrl.signal,cache:'no-store',redirect:'error'};
  if(payload)Object.assign(options,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
  const res=await fetch(apiPath(route),options);
  if(!res.ok)throw Error('HTTP '+res.status+' on '+apiPath(route));
  return await res.json();
 }finally{clearTimeout(timer)}
}
function reviewCloud(){
 cloudStart('Review your plan');
 if(!current||!sum(current.allocation)){cloudMessage.textContent='Wait for a valid preview with blankets to allocate.';return}
 const plan=current,items=cards(),rows=plan.rows;
 if(plan.confirmedId){cloudMessage.textContent="Already saved · "+plan.confirmedId;cloudBody.append(action("View history",()=>browseCloud("history")));return}
 const missing=rows.filter((r,i)=>!matchesRow(items[i].cloudRow,r)).length;
 cloudMessage.textContent=plan.s+' in stock · '+sum(plan.allocation)+' planned. '+(missing?'Save '+missing+(missing===1?' request':' requests')+' first. Then confirm the allocation.':'All requests are saved. Confirm to add this allocation to shared history.');
 rows.forEach((r,i)=>cloudBody.append(el('div',r.name+' · '+r.temp+' °C · '+plan.allocation[i]+' of '+r.need+' planned · '+(matchesRow(items[i].cloudRow,r)?'Saved':'New'))));
 const commit=action(missing?'Save requests':'Confirm & save plan',async()=>{
  if(cloudBusy||commit.disabled)return;
  if(current!==plan){reviewCloud();return}
  cloudBusy=true;commit.disabled=true;$('cloudClose').disabled=true;
  try{
   if(missing){
    for(const [i,r] of rows.entries()){
     const c=items[i];
     if(matchesRow(c.cloudRow,r))continue;
     cloudMessage.textContent='Saving '+r.name+'…';
     const shelter_id=c.cloudRow?.shelter_name===r.name?c.cloudRow.shelter_id:makeId('shelter');
     const {request}=await sharedAPI('requests',{shelter_id,shelter_name:r.name,need:r.need,temp:r.temp});
     if(!matchesRow(request,r)||request.shelter_id!==shelter_id)throw Error('Unexpected request record.');
     c.cloudRow=request;saveDraft();
    }
    reviewCloud();cloudBox.scrollTop=0;return;
   }
   const request_ids=items.map(c=>c.cloudRow.request_id);
   if(new Set(request_ids).size!==rows.length)throw Error('Duplicate request IDs.');
   cloudMessage.textContent='Confirming the allocation…';
   const {confirmation:x}=await sharedAPI('confirm',{stock:plan.s,request_ids});
   if(!hasText(x?.allocation_id)||x.stock!==plan.s||JSON.stringify(x.allocation)!==JSON.stringify(plan.allocation)||
     !Array.isArray(x.requests)||x.requests.length!==rows.length||!x.requests.every((r,i)=>r.request_id===request_ids[i]&&r.allocated===plan.allocation[i]))throw Error('The saved result differs from the preview.');
   plan.confirmedId=x.allocation_id;$('status').textContent='Saved to AWS';$('cloudReview').textContent='View saved plan';
   const msg='Saved to history · '+x.allocation_id;
   $('cloudNotice').textContent=cloudMessage.textContent=msg;
   cloudBody.replaceChildren(action('View history',()=>browseCloud('history')));
  }catch(e){
   cloudMessage.textContent=e.message+' Check '+(missing?'Saved shelter requests':'Allocation history')+' before retrying. A write may have succeeded.';
   cloudBody.replaceChildren(action(missing?'Saved shelter requests':'Allocation history',()=>browseCloud(missing?'requests':'history')));
  }finally{cloudBusy=false;$('cloudClose').disabled=false}
 });
 commit.id='cloudCommit';cloudBody.append(commit);
}
async function browseCloud(route){
 const historyMode=route==='history',token=cloudStart(historyMode?'Allocation history':'Saved shelter requests');
 cloudMessage.textContent='Loading…';
 try{
  const data=await sharedAPI(route);
  if(token!==cloudView)return;
  const list=data[route];
  if(!Array.isArray(list))throw Error('Unexpected response.');
  if(!list.length){cloudMessage.textContent='No saved records yet.';return}
  if(historyMode){
   cloudMessage.textContent='Shared snapshots. These plans do not reserve stock or send deliveries.';
   for(const x of list){
    if(!hasText(x?.allocation_id)||!Array.isArray(x.allocation)||!x.allocation.every(n=>integer(n,0,10000)))continue;
    const entry=el('details');
    entry.append(el('summary',(x.created_at||x.allocation_id)+' · '+sum(x.allocation)+' planned'),el('p','ID '+x.allocation_id+' · Stock '+x.stock),el('p','Allocation · '+x.allocation.join(', ')));
    if(Array.isArray(x.requests))for(const r of x.requests)if(r)entry.append(el('p',rowCaption(r)+' · '+r.allocated+' planned'));
    cloudBody.append(entry);
   }
   return;
  }
  cloudMessage.textContent='Choose one version per shelter. The selected rows replace your local requests in the order listed. Stock stays the same.';
  const choices=[];
  for(const r of list.filter(validCloudRow)){
   const label=el('label'),box=el('input');box.type='checkbox';
   label.append(box,el('span',rowCaption(r)+' · '+(r.created_at||r.request_id)));cloudBody.append(label);choices.push({box,r});
  }
  cloudBody.append(action('Load selected requests',()=>{
   const rows=choices.filter(x=>x.box.checked).map(x=>x.r);
   if(!integer(rows.length,1,30)||['shelter_name','request_id','shelter_id'].some(k=>new Set(rows.map(r=>r[k].trim().toLowerCase())).size!==rows.length)){
    cloudMessage.textContent='Choose 1–30 distinct shelters, one request each.';cloudBox.scrollTop=0;return;
   }
   if(!window.confirm('Replace local requests and clear simulated delivery assignments?'))return;
   entries.replaceChildren();serial=0;
   for(const r of rows){addRow(r.need,r.temp).value=r.shelter_name;cards().at(-1).cloudRow=r}
   cloudBox.close();changed();
  }));
 }catch(e){if(token===cloudView)cloudMessage.textContent='Could not load records. '+e.message}
}
if(onStage){
 $('practiceLabel').textContent='AWS workspace · Deliveries are simulated';
 $('sharedPlan').hidden=false;
 $('cloudReview').onclick=reviewCloud;
 $('cloudLoad').onclick=()=>browseCloud('requests');
 $('cloudHistory').onclick=()=>browseCloud('history');
 $('cloudClose').onclick=()=>cloudBox.close();
 cloudBox.oncancel=e=>{if(cloudBusy)e.preventDefault()};
 cloudBox.onclose=()=>{cloudView++};
}
