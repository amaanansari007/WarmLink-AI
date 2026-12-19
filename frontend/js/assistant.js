(()=>{
 const box=$('coach'),facts=$('coachFacts'),qty=$('coachQty'),pick=$('coachRow');
 const modes=['explainSplit','showGaps','extraStock'];
 let snapshot,mode,flight=null,extra=0;
 function cancel(){
  flight?.abort();flight=null;
  $('coachReply').textContent='';$('coachSend').disabled=false;
 }
 function render(next){
  cancel();mode=next;extra=0;
  const {rows,s,allocation:a}=snapshot;
  modes.forEach(id=>$(id).setAttribute('aria-pressed',String(mode===id)));
  $('coachPick').hidden=mode!==modes[0];$('coachSupply').hidden=mode!==modes[2];
  facts.replaceChildren();
  const show=(title,text)=>facts.append(el('strong',title),el('div',text));
  const name=i=>(i+1)+'. '+rows[i].name;
  if(mode===modes[0]){
   const i=Number(pick.value);
   show(name(i)+' · '+a[i]+' of '+rows[i].need,explanation(rows,s,a,i));
  }else if(mode===modes[1]){
   const gaps=rows.map((r,i)=>({i,n:r.need-a[i]})).filter(x=>x.n>0).sort((a,b)=>b.n-a.n);
   facts.append(el('strong',gaps.length?sum(gaps.map(x=>x.n))+' blankets still needed':'Every request is covered.'));
   for(const g of gaps)facts.append(el('div',name(g.i)+' · '+g.n+' still needed'));
  }else{
   extra=qty.valueAsNumber;
   if(!integer(extra,0,10000-s)){
    facts.textContent='Enter a whole number from 0 to '+(10000-s)+'.';$('coachSend').disabled=true;return;
   }
   if(simulate(rows,s).plan.some((n,i)=>a[i]!==n)){
    facts.textContent='The server uses a different rule. This estimate is unavailable.';$('coachSend').disabled=true;return;
   }
   const {plan,reserve}=simulate(rows,s+extra);
   show(sum(plan)+' planned · '+statistics(rows,plan).short+' still needed',reserve+' in reserve. Only changed allocations appear below.');
   plan.forEach((n,i)=>{if(n!==a[i])facts.append(el('div',name(i)+' · '+a[i]+' → '+n+' blankets'))});
  }
 }
 $('askPlan').onclick=()=>{
  snapshot=current;cancel();
  $('coachSend').hidden=!onStage||!snapshot;
  if(onStage)$('riskHint').textContent='Assess the current plan, excluding any trial blankets. Use sample names. Check AI suggestions against the numbers.';
  if(!snapshot){$('coachTotals').textContent='Wait for a valid plan, then reopen this window.';facts.replaceChildren();
   for(const id of ['coachOptions','coachPick','coachSupply'])$(id).hidden=true;
  }else{
   $('coachOptions').hidden=false;
   const {rows,s,allocation}=snapshot;
   $('coachTotals').textContent=s+' in stock · '+sum(allocation)+' planned · '+statistics(rows,allocation).short+' still needed';
   pick.replaceChildren();rows.forEach((r,i)=>{const opt=el('option',(i+1)+'. '+r.name);opt.value=String(i);pick.append(opt)});
   pick.value='0';qty.max=10000-s;qty.value=Math.min(20,10000-s);render(modes[0]);
  }
  box.showModal();
 };
 modes.forEach(id=>$(id).onclick=()=>render(id));
 pick.onchange=()=>render(modes[0]);qty.oninput=()=>render(modes[2]);
 $('coachClose').onclick=()=>box.close();
 box.onclose=cancel;
 $('coachSend').onclick=async()=>{
  if(!onStage||flight||!snapshot)return;
  const reply=$('coachReply'),button=$('coachSend');
  if(snapshot!==current){reply.textContent='Plan changed. Reopen the assistant.';return}
  const requests=snapshot.rows.map(({name,need,temp},i)=>({id:'shelter-'+(i+1),name,need,temp}));
  const job=new AbortController();
  flight=job;button.disabled=true;reply.textContent='Assessing the current plan…';
  const timer=setTimeout(()=>job.abort(),20000);
  try{
   const res=await fetch(apiPath('insights'),{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({stock:snapshot.s,requests}),signal:job.signal,redirect:'error'});
   if(!res.ok)throw Error();
   const data=await res.json();
   if(flight!==job)return;
   if(current!==snapshot){reply.textContent='Plan changed. Reopen the assistant.';return}
   const risk=x=>['LOW','MEDIUM','HIGH'].includes(x);
   const items=data.shelter_insights;
   if(!risk(data.overall_risk)||!hasText(data.summary)||!hasText(data.allocation_explanation)||
      !Array.isArray(items)||items.length!==requests.length)throw Error();
   const byId=new Map(items.map(x=>[x.id,x]));
   const output=[el('strong','Overall risk · '+data.overall_risk),el('p',data.summary)];
   for(const row of requests){
    const x=byId.get(row.id);
    if(!x||!risk(x.risk_level)||!Array.isArray(x.risk_factors)||!x.risk_factors.every(hasText)||!hasText(x.explanation))throw Error();
    output.push(el('strong',row.name+' · '+x.risk_level));
    if(x.risk_factors.length)output.push(el('div',x.risk_factors.join(' · ')));
    output.push(el('p',x.explanation));
   }
   reply.replaceChildren(...output,el('strong','How blankets were allocated'),el('p',data.allocation_explanation));
  }catch{
   if(flight===job)reply.textContent='AI insights unavailable. Your plan is unchanged. You can still explore the figures above.';
  }finally{
   clearTimeout(timer);
   if(flight===job){flight=null;button.disabled=false}
  }
 };
})();
