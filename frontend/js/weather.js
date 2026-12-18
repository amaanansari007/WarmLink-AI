// Kanpur city centre only. No shelter data leaves the browser for this lookup.
const weatherURL='https://api.open-meteo.com/v1/forecast?latitude=26.4499&longitude=80.3319&hourly=temperature_2m&timezone=Asia%2FKolkata';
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
function showWeather(f){
 forecast=f;
 const time=new Date(f.ms).toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit'});
 $('forecastStatus').replaceChildren(el('strong',f.low+' °C'),el('div',f.day+' 18:00 – '+f.next+' 06:00 IST'),el('div','Retrieved at '+time+' IST'));
 $('forecastPreview').hidden=false;
 previewWeather();
}
async function getWeather(){
 weatherFlight?.abort();
 forecast=null;
 const box=$('forecastStatus');
 $('forecastPreview').hidden=true;
 $('weatherRefresh').disabled=true;
 for(let attempt=0;attempt<2;attempt++){
  const controller=new AbortController();
  weatherFlight=controller;
  const timeout=setTimeout(()=>controller.abort(),8500);
  box.textContent=attempt?'Trying again with a wider forecast window…':'Looking up the overnight low…';
  const now=Date.now();
  const range=attempt?'forecast_days=3':'start_date='+istDay(now)+'&end_date='+istDay(now+86400000);
  let status=0,reason='Could not connect to Open-Meteo. Check your connection.';
  try{
   const res=await fetch(weatherURL+'&'+range,{signal:controller.signal,referrerPolicy:'no-referrer',credentials:'omit',cache:'no-store'});
   status=res.status;
   if(!res.ok){
    reason=status===429?'Open-Meteo has temporarily limited requests. Try again later.':'Open-Meteo returned HTTP '+status+'. Please try again later.';
    throw Error(reason);
   }
   reason='Open-Meteo did not return a complete overnight forecast for these dates. Check your device date.';
   const f=overnight(await res.json(),Date.now());
   if(weatherFlight!==controller)return;
   showWeather(f);
   return;
  }catch(err){
   if(weatherFlight!==controller)return;
   if(controller.signal.aborted)reason='The forecast request timed out.';
   if(!attempt && ![401,403,429].includes(status))continue;
   console.warn('Kanpur forecast:',err.message);
   box.textContent=reason+' Your plan is unchanged. Close this window to enter a low manually.';
   return;
  }finally{
   clearTimeout(timeout);
   if(weatherFlight===controller){
    weatherFlight=null;
    $('weatherRefresh').disabled=false;
   }
  }
 }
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
