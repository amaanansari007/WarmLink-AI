function el(tag,text,cls){
 const n=document.createElement(tag);
 if(text!=null)n.textContent=text;
 if(cls)n.className=cls;
 return n;
}
function action(text,fn){const b=el('button',text);b.type='button';b.onclick=fn;return b}
function pct(a,b){return b?Math.floor(a/b*1000)/10+'%':'0%'}
function badge(n,r){return el('span',shortage(n,r),'badge '+(n/r.need<.6?'low':''))}
function meter(name,value,total,type=''){
 const row=el('div',null,'barline '+type),bar=el('div',null,'track'),fill=el('i');
 fill.style.width=pct(value,total);bar.append(fill);row.append(el('span',name),bar,el('b',String(value)));return row;
}
function tiles(parent,values){
 const group=el('div',null,'tiles');
 for(const [label,n,desc] of values){
  const card=el('div');card.append(el('span',label),el('strong',n),el('span',desc));group.append(card);
 }
 parent.append(group);
}
function compareInto(box,rows,s,a){
 box.replaceChildren();
 const methods=alternatives(rows,s,a);
 tiles(box,methods.map(([name,p])=>{const t=statistics(rows,p);return [name,t.reach+' / '+rows.length+' reached',t.full+' fully covered · '+(rows.length-t.reach)+' left out']}));
 const diff=a.filter(Boolean).length-methods[0][1].filter(Boolean).length;
 const names=rows.filter((r,i)=>a[i]<methods[0][1][i]).map(r=>r.name);
 box.append(el('p',(diff===0?'WarmLink and coldest first reach the same number of shelters.':'WarmLink reaches '+Math.abs(diff)+(diff>0?' more':' fewer')+' than coldest first.')+
 (names.length?' Smaller allocations than coldest first at '+names.join(', ')+'.':'')+' All three use '+sum(a)+' blankets.','tip'));
 rows.forEach((r,i)=>{
  const row=el('div',null,'compareRow'),label=el('div'),bars=el('div');
  label.append(el('h3',r.name),el('p',r.need+' requested · '+r.temp+' °C'));
  methods.forEach(([name,p],j)=>bars.append(meter(name,p[i],r.need,'method'+j)));
  row.append(label,bars);box.append(row);
 });
}
function explain(i){
 if(!current)return;
 const {rows,s,allocation:a}=current,r=rows[i];
 $('whyName').textContent=r.name;
 $('whyText').replaceChildren(badge(a[i],r),meter('Blankets planned',a[i],r.need),
  el('p',explanation(rows,s,a,i)),el('p','The first round favors the lowest share covered, then colder temperatures. Ties follow request order.','muted'));
 $('why').showModal();
}
$('exitWhy').onclick=()=>$('why').close();
let displayMode='grid';
function edit(i){page('workspace');cards()[i].querySelectorAll('input')[1].focus()}
function directory(){
 const box=$('places');box.replaceChildren();
 if(!current){box.textContent='Complete your requests in the planner first.';return}
 const {rows,allocation:a}=current;
 const found=rows.map((r,i)=>({...r,i})).filter(r=>r.name.toLowerCase().includes($('find').value.trim().toLowerCase())&&
 (!$('cover').value||shortage(a[r.i],r)===$('cover').value)&&
 (!$('climate').value||($('climate').value==='cold')===(r.temp<=5)));
 for(const k of ['grid','list','map'])$(k+'Mode').setAttribute('aria-pressed',String(k===displayMode));
 if(!found.length){box.textContent='No matches. Try another name or clear the filters.';return}
 const list=el('div',null,'catalog '+(displayMode==='map'?'list':displayMode));
 if(displayMode==='map'){
  const map=el('div',null,'map');
  map.style.minHeight=Math.max(280,Math.ceil(rows.length/5)*92+70)+'px';
  map.append(el('span','ILLUSTRATIVE ONLY · FICTIONAL POSITIONS'));
  found.forEach(({i,name})=>{
   const pin=action(String(i+1),()=>explain(i));
   pin.setAttribute('aria-label',name+' details');pin.title=name+' · '+a[i]+' blankets';
   pin.style.left=(10+i%5*19)+'%';pin.style.top=(90+Math.floor(i/5)*82+(i%2)*26)+'px';
   if(a[i]<rows[i].need)pin.className='unmet';
   map.append(pin);
  });
  box.append(map,el('p','Tap a numbered pin for the allocation. Orange marks unmet demand. This schematic cannot be used for navigation.','muted'));
 }
 found.forEach(r=>{
  const c=el('div',null,'place'),i=r.i;
  c.append(el('h3',(i+1)+'. '+r.name),badge(a[i],r),el('p',r.temp+' °C · '+a[i]+' of '+r.need+' planned'),
    action('Why this amount?',()=>explain(i)),action('Edit',()=>edit(i)));
  list.append(c);
 });
 box.append(list);
}
for(const k of ['grid','list','map'])$(k+'Mode').onclick=()=>{displayMode=k;directory()};
for(const k of ['find','cover','climate'])$(k).oninput=directory;
$('newPlace').onclick=()=>requestDialog();
