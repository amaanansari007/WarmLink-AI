const sum=a=>a.reduce((s,v)=>s+v,0);
function coldestFirst(rows,supply){
 const result=rows.map(()=>0);
 const order=rows.map((_,i)=>i).sort((a,b)=>rows[a].temp-rows[b].temp||a-b);
 for(const i of order){
  result[i]=Math.min(supply,rows[i].need);
  supply-=result[i];
 }
 return result;
}
// Deterministic preview matching the Python rule. Never writes inventory.
function simulate(rows,supply){
 const first=rows.map(()=>0), targets=rows.map(r=>Math.ceil(r.need/4));
 const order=rows.map((r,i)=>i).sort((a,b)=>rows[a].temp-rows[b].temp||a-b);
 if(sum(targets)<=supply){first.splice(0,first.length,...targets);supply-=sum(targets)}
 else while(supply>0){
  let winner=-1;
  for(const i of order)if(first[i]<targets[i]&&(winner<0||first[i]*rows[winner].need<first[winner]*rows[i].need))winner=i;
  if(winner<0)break;
  first[winner]++;supply--;
 }
 const plan=first.slice();
 for(const i of order){
  const bonus=Math.min(supply,rows[i].need-plan[i]);
  plan[i]+=bonus;supply-=bonus;
 }
 return {first,targets,plan,order,reserve:supply};
}
// Largest-remainder rounding keeps all allocations integral.
function proportional(rows,supply){
 const total=sum(rows.map(r=>r.need)),cap=Math.min(supply,total);
 const parts=rows.map(r=>Math.floor(r.need*cap/total));
 const ranked=rows.map((r,i)=>({i,remainder:r.need*cap%total})).sort((a,b)=>b.remainder-a.remainder||a.i-b.i);
 ranked.slice(0,cap-sum(parts)).forEach(({i})=>parts[i]++);
 return parts;
}
function statistics(rows,plan){
 return {reach:plan.filter(n=>n>0).length,full:plan.filter((n,i)=>n===rows[i].need).length,
  need:sum(rows.map(r=>r.need)),used:sum(plan),short:sum(rows.map((r,i)=>r.need-plan[i]))};
}
function alternatives(rows,s,warm){
 return [['Coldest first',coldestFirst(rows,s)],['Proportional',proportional(rows,s)],['WarmLink',warm]];
}
function shortage(n,r){return n===r.need?'Covered':n/r.need<.3?'Severe shortage':n/r.need<.6?'High shortage':'Partly covered'}
function explanation(rows,s,plan,i){
 const sim=arguments[4]||simulate(rows,s),r=rows[i],n=plan[i];
 if(sim.plan.some((v,k)=>v!==plan[k]))return 'The server used a different allocation rule. Only the returned quantities are shown.';
 const more=n-sim.first[i];
 return 'Initial share '+sim.first[i]+' of '+sim.targets[i]+' targeted (25% rounded up). '+
 (sum(sim.targets)>s?'Stock ran out before every target was met.':
 'Temperature rank '+(sim.order.indexOf(i)+1)+' of '+rows.length+' at '+r.temp+' °C. '+more+' more after the initial round.')+
 ' '+(r.need-n)+' still needed.';
}
