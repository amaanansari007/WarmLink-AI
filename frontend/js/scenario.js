let trialBase=null;
function trialAdd(r){
 const line=el('div',null,'entry');
 line.innerHTML='<label>Shelter<input required maxlength="36"></label><label>Blankets<input required type="number" min="1" max="10000"></label><label>Low °C<input required type="number" min="-50" max="50"></label>';
 const [name,need,temp]=line.querySelectorAll('input');
 name.value=r.name;need.value=r.need;temp.value=r.temp;
 line.append(action('×',()=>{line.remove();trial()}));
 line.querySelector('button').setAttribute('aria-label','Remove scenario shelter');
 $('trialRows').append(line);
}
function loadScenario(){
 if(!current){$('scenario').textContent='Wait for the planner or complete your requests.';return}
 trialBase=current.s;
 $('trialStock').value=trialBase;
 $('trialRows').replaceChildren();
 current.rows.forEach(trialAdd);
 trial();
}
function trial(){
 const form=$('trialRows'),s=$('trialStock').valueAsNumber,box=$('scenario');
 const lines=Array.from(form.children);
 lines.forEach(c=>c.querySelector('button').disabled=lines.length<=1);
 $('trialAdd').disabled=lines.length>=30;
 if(!form.checkValidity()||!lines.length||!integer(s,0,10000)){
  box.textContent='Use whole numbers and complete all scenario fields.';return
 }
 const rows=lines.map(c=>{
  const [n,r,t]=c.querySelectorAll('input');
  return {name:n.value,need:r.valueAsNumber,temp:t.valueAsNumber};
 });
 const demand=sum(rows.map(r=>r.need));
 $('slide').max=Math.min(10000,Math.max(200,trialBase+100,demand+50,s));
 $('slide').value=s;
 $('meet').disabled=demand>10000;
 $('meet').onclick=()=>{if(demand<=10000){$('trialStock').value=demand;trial()}};
 const sim=simulate(rows,s),{plan,first,reserve}=sim;
 box.replaceChildren();
 const lead=el('div',null,'lead');
 lead.append(el('span','SCENARIO ONLY'),el('h2',pct(sum(plan),demand)+' of demand covered'),
 el('p',Math.max(0,demand-s)+' missing · '+reserve+' left over · '+(s-trialBase>=0?'+':'')+(s-trialBase)+' vs. copied stock'));
 box.append(lead,el('h3','How WarmLink divides '+s+' blankets'),el('p',sum(first)+' in the initial round + '+(sum(plan)-sum(first))+' by temperature.'));
 rows.forEach((r,i)=>{
  const detail=el('details');detail.append(el('summary',r.name+' · '+plan[i]+' of '+r.need),el('p',explanation(rows,s,plan,i,sim)));box.append(detail);
 });
 const comp=el('div');compareInto(comp,rows,s,plan);box.append(comp);
}
$('trialStock').oninput=trial;
$('slide').oninput=()=>{$('trialStock').value=$('slide').value;trial()};
$('trialRows').oninput=trial;
$('trialRows').onsubmit=e=>e.preventDefault();
$('trialAdd').onclick=()=>{trialAdd({name:'Extra shelter '+($('trialRows').children.length+1),need:20,temp:5});trial()};
$('restoreScenario').onclick=loadScenario;
document.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{
 $('trialStock').value=Math.min(10000,Math.max(0,(Number($('trialStock').value)||0)+Number(b.dataset.step)));trial()
});
