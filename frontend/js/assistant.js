// Enable only after the protected same-origin /assist route is deployed.
const assistantEnabled=false;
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
  snapshot=current;cancel();$('coachAI').hidden=!(onStage&&assistantEnabled&&snapshot);
  $('coachQuestion').value='';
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
 $('coachClose').onclick=()=>box.close();box.onclose=cancel;
 $('coachAI').onsubmit=async e=>{
  e.preventDefault();
  const question=$('coachQuestion').value.trim(),reply=$('coachReply');
  if(!assistantEnabled||!onStage||flight||$('coachSend').disabled)return;
  if(!question||question.length>300){reply.textContent='Enter a question of up to 300 characters.';return}
  if(!snapshot||snapshot!==current){reply.textContent='The plan changed. Reopen the assistant.';return}
  const controller=new AbortController();flight=controller;
  const timeout=setTimeout(()=>controller.abort(),20000);
  $('coachSend').disabled=true;reply.textContent='Preparing an explanation…';
  try{
   const payload={question,view:mode,stock:snapshot.s,requests:snapshot.rows.map(({need,temp})=>({need,temp})),shelter:mode===modes[0]?Number(pick.value)+1:null,extra};
   const res=await fetch(apiPath('assist'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:controller.signal,redirect:'error'});
   if(!res.ok)throw Error('Unavailable');
   const data=await res.json();
   if(!hasText(data.answer)||data.answer.length>2000)throw Error('Invalid answer');
   if(flight===controller)reply.textContent=snapshot===current?'AI explanation · Check figures against the plan above.\n'+data.answer:'Plan changed. Reopen the assistant.';
  }catch{if(flight===controller)reply.textContent='AI unavailable. The local calculations above are still available.'}
  finally{clearTimeout(timeout);if(flight===controller){flight=null;$('coachSend').disabled=false}}
 };
})();
