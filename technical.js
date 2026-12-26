(function(){
"use strict";
const section=document.getElementById("technical");
if(!section)return;
const panel=document.createElement("div");
panel.className="card";
panel.innerHTML='<h2>Technical analysis engine · CSV import</h2><p class="muted">Upload historical OHLCV data exported from your broker (CSV). Required columns: Date, Open, High, Low, Close; Volume is recommended. Calculations run in your browser. Your file is not uploaded.</p><div class="search"><input id="ohlcvFile" type="file" accept=".csv,text/csv"><select id="taTimeframe"><option value="D">Daily</option><option value="W">Weekly</option><option value="M">Monthly</option></select><button id="runTA">Run analysis</button></div><p id="taStatus" class="small">No price history loaded.</p><div id="taOutput"></div>';
section.prepend(panel);
let sourceRows=[];
const $=id=>document.getElementById(id);
const fmt=n=>Number.isFinite(n)?n.toFixed(2):"—";
function parseCSV(text){
 const lines=text.replace(/^\uFEFF/,"").split(/\r?\n/).filter(x=>x.trim());
 if(lines.length<30)throw Error("Please upload at least 30 daily rows for useful indicator calculations.");
 const split=line=>{let a=[],v="",q=false;for(let i=0;i<line.length;i++){let c=line[i];if(c==='"'){if(q&&line[i+1]==='"'){v+='"';i++;}else q=!q;}else if(c===","&&!q){a.push(v.trim());v="";}else v+=c;}a.push(v.trim());return a;};
 const head=split(lines[0]).map(x=>x.toLowerCase().replace(/[^a-z]/g,""));
 const idx=(...names)=>head.findIndex(x=>names.includes(x));
 const di=idx("date","datetime","timestamp"),oi=idx("open"),hi=idx("high"),li=idx("low"),ci=idx("close","ltp","adjclose"),vi=idx("volume","vol","qty");
 if([di,oi,hi,li,ci].some(x=>x<0))throw Error("CSV needs Date, Open, High, Low and Close columns. Please check the header row.");
 const out=[];
 for(const line of lines.slice(1)){const a=split(line);const date=new Date(a[di]);const row={date,open:Number(a[oi]),high:Number(a[hi]),low:Number(a[li]),close:Number(a[ci]),volume:vi<0?0:Number(String(a[vi]).replace(/,/g,""))};if(!isNaN(date)&&[row.open,row.high,row.low,row.close].every(Number.isFinite)&&row.high>=row.low)out.push(row);}
 out.sort((a,b)=>a.date-b.date);
 const unique=out.filter((r,i)=>!i||r.date.getTime()!==out[i-1].date.getTime());
 if(unique.length<30)throw Error("Only "+unique.length+" valid rows found. Need at least 30.");
 return unique;
}
function aggregate(rows,tf){
 if(tf==="D")return rows;
 const groups=new Map();
 rows.forEach(r=>{let d=new Date(r.date),key;if(tf==="W"){let day=(d.getDay()+6)%7;d.setDate(d.getDate()-day);key=d.toISOString().slice(0,10);}else key=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);});
 return [...groups.values()].map(g=>({date:g[0].date,open:g[0].open,high:Math.max(...g.map(x=>x.high)),low:Math.min(...g.map(x=>x.low)),close:g[g.length-1].close,volume:g.reduce((s,x)=>s+x.volume,0)}));
}
function ema(values,p){let out=Array(values.length).fill(null),k=2/(p+1),seed=values.slice(0,p).reduce((a,b)=>a+b,0)/p;if(values.length<p)return out;out[p-1]=seed;for(let i=p;i<values.length;i++)out[i]=values[i]*k+out[i-1]*(1-k);return out;}
function sma(values,p){return values.map((_,i)=>i<p-1?null:values.slice(i-p+1,i+1).reduce((a,b)=>a+b,0)/p);}
function calc(r){
 const c=r.map(x=>x.close),tr=r.map((x,i)=>i?Math.max(x.high-x.low,Math.abs(x.high-r[i-1].close),Math.abs(x.low-r[i-1].close)):x.high-x.low);
 const e12=ema(c,12),e26=ema(c,26),mac=e12.map((v,i)=>v===null||e26[i]===null?null:v-e26[i]),firstMac=mac.findIndex(x=>x!==null),sig=Array(c.length).fill(null);if(firstMac>=0){const tail=ema(mac.slice(firstMac),9);tail.forEach((v,j)=>sig[firstMac+j]=v);}
 const gains=[],losses=[];for(let i=0;i<c.length;i++){let d=i?c[i]-c[i-1]:0;gains.push(Math.max(0,d));losses.push(Math.max(0,-d));}
 const avgG=ema(gains,14),avgL=ema(losses,14),rsi=c.map((_,i)=>avgG[i]===null||avgL[i]===null?null:avgL[i]===0?100:100-100/(1+avgG[i]/avgL[i]));
 const s20=sma(c,20),s50=sma(c,50),s200=sma(c,200),sd=c.map((_,i)=>i<19?null:Math.sqrt(c.slice(i-19,i+1).reduce((a,b)=>a+(b-s20[i])**2,0)/20));
 const atr=ema(tr,14);
 return {e20:ema(c,20),e50:ema(c,50),s20,s50,s200,rsi,mac,sig,hist:mac.map((x,i)=>x===null||sig[i]===null?null:x-sig[i]),upper:s20.map((x,i)=>x===null?null:x+2*sd[i]),lower:s20.map((x,i)=>x===null?null:x-2*sd[i]),atr};
}
function candlePattern(r){if(r.length<2)return "Insufficient candles";const x=r[r.length-1],p=r[r.length-2],body=Math.abs(x.close-x.open),range=Math.max(x.high-x.low,1e-9),upper=x.high-Math.max(x.open,x.close),lower=Math.min(x.open,x.close)-x.low;let a=[];if(body/range<.1)a.push("Doji");if(lower>2*body&&upper<body)a.push("Hammer-like candle");if(upper>2*body&&lower<body)a.push("Shooting-star-like candle");if(x.close>x.open&&p.close<p.open&&x.open<=p.close&&x.close>=p.open)a.push("Bullish engulfing");if(x.close<x.open&&p.close>p.open&&x.open>=p.close&&x.close<=p.open)a.push("Bearish engulfing");return a.length?a.join(", "):"No listed reversal candle detected";}
function render(){
 if(!sourceRows.length){$("taStatus").textContent="Choose a broker-exported CSV file first.";return;}
 const tf=$("taTimeframe").value,rows=aggregate(sourceRows,tf);
 if(rows.length<30){$("taStatus").textContent="Not enough "+(tf==="W"?"weekly":tf==="M"?"monthly":"daily")+" candles after aggregation. Upload a longer daily history.";return;}
 const z=calc(rows),i=rows.length-1,last=rows[i],prev=rows[i-1],trend=z.e20[i]!==null&&z.e50[i]!==null?(last.close>z.e20[i]&&z.e20[i]>z.e50[i]?"Bullish alignment":last.close<z.e20[i]&&z.e20[i]<z.e50[i]?"Bearish alignment":"Mixed / range-bound"):"Insufficient history";
 const macdState=z.hist[i]===null?"Unavailable":z.hist[i]>0?"MACD histogram positive":"MACD histogram negative";
 const rsiState=z.rsi[i]===null?"Unavailable":z.rsi[i]>=70?"Overbought zone":z.rsi[i]<=30?"Oversold zone":"Neutral zone";
 const start=Math.max(0,i-20),slice=rows.slice(start,i+1),support=Math.min(...slice.map(x=>x.low)),resistance=Math.max(...slice.map(x=>x.high));
 const rowsHtml=[["Latest close",fmt(last.close)],["RSI (14)",fmt(z.rsi[i])+" · "+rsiState],["MACD (12,26,9)",fmt(z.mac[i])+" / signal "+fmt(z.sig[i])],["EMA 20 / EMA 50",fmt(z.e20[i])+" / "+fmt(z.e50[i])],["SMA 20 / 50 / 200",fmt(z.s20[i])+" / "+fmt(z.s50[i])+" / "+fmt(z.s200[i])],["Bollinger (20,2)",fmt(z.lower[i])+" – "+fmt(z.upper[i])],["ATR (14)",fmt(z.atr[i])],["20-candle support / resistance",fmt(support)+" / "+fmt(resistance)],["Trend alignment",trend],["MACD momentum",macdState],["Latest candle",candlePattern(rows)]];
 $("taOutput").innerHTML='<div class="notice">Educational technical calculations from your uploaded file only. They are not a recommendation or a guaranteed signal. '+(tf==="D"?"Daily":tf==="W"?"Weekly": "Monthly")+' candles: '+rows.length+'. Latest bar: '+last.date.toLocaleDateString('en-IN')+'.</div>'+rowsHtml.map(x=>'<div class="metric"><span>'+x[0]+'</span><b style="text-align:right">'+x[1]+'</b></div>').join("");
 $("taStatus").textContent="Loaded "+sourceRows.length+" daily rows from "+sourceRows[0].date.toLocaleDateString('en-IN')+" to "+sourceRows[sourceRows.length-1].date.toLocaleDateString('en-IN')+".";
}
$("ohlcvFile").addEventListener("change",async e=>{const f=e.target.files[0];if(!f)return;try{sourceRows=parseCSV(await f.text());$("taStatus").textContent="CSV loaded. Choose timeframe and tap Run analysis.";$("taOutput").innerHTML="";}catch(err){sourceRows=[];$("taStatus").textContent=err.message;}});
$("runTA").addEventListener("click",render);
$("taTimeframe").addEventListener("change",()=>{if(sourceRows.length)render();});
})();