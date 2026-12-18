// Kanpur city centre only. No shelter data leaves the browser for this lookup.
const weatherURL='https://api.open-meteo.com/v1/forecast?latitude=26.4499&longitude=80.3319&hourly=temperature_2m&timezone=Asia%2FKolkata&forecast_days=2';
const istDay=ms=>new Date(ms+19800000).toISOString().slice(0,10);
function overnight(data,ms){
 const day=istDay(ms),next=istDay(ms+86400000);
 const times=data?.hourly?.time,values=data?.hourly?.temperature_2m;
 if(data?.utc_offset_seconds!==19800||data?.hourly_units?.temperature_2m!=='°C'||!Array.isArray(times)||!Array.isArray(values))throw Error('Missing data');
 const lows=[];
 for(let h=18;h<=30;h++){
  const key=(h<24?day:next)+'T'+String(h%24).padStart(2,'0')+':00';
  const v=values[times.indexOf(key)];
  if(!Number.isFinite(v)||v < -50||v > 50)throw Error('Incomplete night');
  lows.push(v);
 }
 const low=Math.min(...lows);
 return {day,next,ms,low,rounded:Math.round(low)};
}
let weatherFlight=null,forecast=null;
function tagForecast(card,day){
 const field=card.querySelectorAll('input')[2];
 field.dataset.night=day;
 card.querySelector('.wxTag').textContent=day?'Kanpur · Open-Meteo · night of '+day+' · Check date before reuse':'';
}
function previewWeather(){
 if(!forecast)return;
 const row=readRows()[Number($('weatherTarget').value)];
 $('weatherChange').textContent=row.name+' · '+row.temp+' °C → '+forecast.rounded+' °C. Changing a low recalculates the plan and replaces delivery assignments.';
 $('weatherUse').disabled=row.temp===forecast.rounded;
 if($('weatherUse').disabled)$('weatherChange').textContent+=' Already matches.';
}
async function getWeather(){
 weatherFlight?.abort();
 const controller=new AbortController();weatherFlight=controller;forecast=null;
 const timeout=setTimeout(()=>controller.abort(),10000);
 const box=$('forecastStatus');
 $('forecastPreview').hidden=true;
 box.textContent='Looking up the overnight low…';
 try{
  const res=await fetch(weatherURL,{signal:controller.signal,referrerPolicy:'no-referrer',credentials:'omit',cache:'no-store'});
  if(!res.ok)throw Error('Weather unavailable');
  const data=await res.json();
  if(weatherFlight!==controller)return;
  const f=overnight(data,Date.now());forecast=f;
  const time=new Date(f.ms).toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit'});
  box.replaceChildren(el('strong',f.low+' °C'),el('div',f.day+' 18:00 – '+f.next+' 06:00 IST'),el('div','Retrieved at '+time+' IST'));
  $('forecastPreview').hidden=false;previewWeather();
 }catch{
  if(weatherFlight===controller)box.textContent='Forecast unavailable. Retry or close this window and enter a low manually. Your plan is unchanged.';
 }finally{clearTimeout(timeout);if(weatherFlight===controller)weatherFlight=null}
}
$('forecastOpen').onclick=()=>{
 if(!form.reportValidity())return;
 const list=$('weatherTarget');list.replaceChildren();
 readRows().forEach((r,i)=>{const opt=el('option',r.name+' · '+r.temp+' °C');opt.value=String(i);list.append(opt)});
 list.value='0';$('forecastBox').showModal();return getWeather();
};
$('weatherRefresh').onclick=getWeather;
$('weatherTarget').onchange=previewWeather;
$('forecastClose').onclick=()=>$('forecastBox').close();
$('forecastBox').onclose=()=>{weatherFlight?.abort();weatherFlight=null;forecast=null};
$('weatherUse').onclick=()=>{
 if(!forecast)return;
 if(istDay(Date.now())!==forecast.day||Date.now()-forecast.ms>1800000){getWeather();return}
 const i=Number($('weatherTarget').value),card=cards()[i];
 if(!card||$('weatherUse').disabled)return;
 if(batch&&!window.confirm('Applying this forecast replaces the confirmed delivery board. Continue?'))return;
 card.querySelectorAll('input')[2].value=forecast.rounded;
 tagForecast(card,forecast.day);
 $('forecastBox').close();changed();
};
