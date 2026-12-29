// Screen: draws the story and handles buttons, search and charts.
const $=id=>document.getElementById(id);
function pieChart(title,years,key){
  const total=years.reduce((t,r)=>t+Math.max(0,r.fig?.[key]||0),0);
  const point=a=>`${(100*Math.sin(a)).toFixed(2)} ${(-100*Math.cos(a)).toFixed(2)}`;
  let at=0,n=0,slices="";
  const legend=years.map((r,i)=>{
    const v=r.fig?.[key];let color="transparent",text="No data",share="";
    if(v!==undefined){
      text=money(v)+(r.fig.fixed?" *":"");
      if(v>0){
        color=`hsl(${(250+n++*47)%360} 58% 52%)`;
        const from=at,to=at+=v/total*2*Math.PI,mid=(from+to)/2,full=v===total;
        const look=`data-i="${i}" fill="${color}" style="--dx:${(9*Math.sin(mid)).toFixed(1)}px;--dy:${(-9*Math.cos(mid)).toFixed(1)}px"`;
        slices+=full?`<circle r="100" ${look}/>`:`<path d="M0 0L${point(from)}A100 100 0 ${to-from>Math.PI?1:0} 1 ${point(to)}Z" ${look}/>`;
        share=Math.round(v/total*100)+"% of total";
      }else share=v<0?"Loss, not in pie":"0%";
    }
    return `<li tabindex="0" role="button" aria-pressed="false" data-i="${i}"><i style="background:${color}"></i><span>${fy(r.y)}</span><b class="${v<0?"loss":""}">${text}</b><small class="${v<0?"loss":"mute"}">${share}</small></li>`;
  }).join("");
  const svg=total>0?`<svg class="pie" viewBox="-115 -115 230 230" role="img" aria-label="${title} share by year. Values are listed alongside.">${slices}</svg>`:'<p class="mute">No positive values to draw.</p>';
  return `<div class="pies"><div class="piewrap">${svg}<p class="picked" role="status">Tap a slice or a year</p></div><ul>${legend}</ul></div>`;
}

function barChart(years,key){
  const vals=years.map(r=>r.fig?.[key]||0),hi=Math.max(0,...vals),lo=Math.min(0,...vals),span=hi-lo||1;
  const zero=-lo/span*100;
  return `<div class="cols">`+years.map(r=>{
    const v=r.fig?.[key],size=Math.abs(v||0)/span*100;
    const short=v===undefined?"No data":money(v).replace("₹","").replace(" crore"," Cr").replace(" lakh"," L")+(r.fig.fixed?"*":"");
    const edge=v<0?zero-size:zero+size;
    return `<div class="col"><div class="plot"><s style="bottom:${zero}%"></s>${v===undefined?"":`<div class="bar ${v<0?"neg":""}" style="bottom:${v<0?zero-size:zero}%;height:${size}%"></div>`}<b class="${v<0?"loss":v===undefined?"mute":""}" style="${v<0?`top:${100-edge}%`:`bottom:${edge}%`}">${short}</b></div><span>${fy(r.y)}</span></div>`;
  }).join("")+"</div>";
}

function chart(title,years,key){
  if(key==="pro")return `<section class="chart"><h2>${title}</h2><div class="panel">${barChart(years,key)}</div></section>`;
  const btn=(type,label,on)=>`<button type="button" data-type="${type}" aria-pressed="${on}">${label}</button>`;
  return `<section class="chart"><div class="head"><h2>${title}</h2><div class="switch" role="group" aria-label="Chart type for ${title}">${btn("bar","Bar",true)}${btn("pie","Pie",false)}</div></div><div class="panel"><div data-view="bar">${barChart(years,key)}</div><div data-view="pie" hidden>${pieChart(title,years,key)}</div></div></section>`;
}

// Compares only with the financial year just before.
function yoy(years,r,key){
  const before=years.find(x=>x.y===r.y-1),f=r.fig,p=before?.fig;
  if(!f||!p)return "";
  if(f.fixed||p.fixed)return '<small class="delta mute">Not compared: unit unverified</small>';
  const v=f[key],w=p[key];let text;
  if(key==="pro"&&(v<0||w<0))text=v<0&&w<0?(v>w?"Loss narrowed":v<w?"Loss widened":"Same loss"):v<0?"Turned to loss":"Back to profit";
  else if(w>0){const c=(v-w)/w*100;text=(c>=0?"+":"−")+Math.abs(c).toFixed(1)+"%"}
  else return "";
  const part=before.events.some(e=>e.form==="Incorporation");
  return `<small class="delta ${v<w?"down":"up"}">${text} vs ${part?"part year":"last year"}</small>`;
}

const badge=title=>{const r=rule(title);return {label:r.label,level:r.severity==="medium"?"mid":r.severity}};

// Every event in filing order. Milestones come only from the figures used in the analysis.
const CATEGORY={"Incorporation":["company","🏢","Company incorporated"],"Accounts":["accounts","📄","Annual accounts filed"],"Annual return":["company","🗂️","Annual return filed"],"Share allotment":["money","💰","Capital raised"],"Loan registered":["money","🏦","Loan registered"],"Loan repaid":["money","✅","Loan repaid"],"Director joined":["people","👤","Director appointed"],"Director left":["people","🚪","Director left"]};

function milestones(series){
  const found=new Map(),done=new Set();
  let before;
  const add=(f,text)=>found.set(f.raw,[...(found.get(f.raw)||[]),text]);
  series.forEach(r=>{
    const f=r.fig;
    if(f.fixed)return; // never build a milestone on an unverified figure
    if(f.pro<0)add(f,before?.y===r.y-1&&before.fig.pro>=0?"Turned to a loss":"Loss year");
    else if(f.pro>0&&!done.has("profit")){done.add("profit");add(f,"First reported profit")}
    else if(f.pro>0&&before?.y===r.y-1&&before.fig.pro<0)add(f,"Back to profit");
    [[100,"₹1 crore"],[500,"₹5 crore"],[1000,"₹10 crore"]].forEach(([limit,name])=>{
      if(f.rev>=limit&&!done.has(limit)){done.add(limit);add(f,"First usable accounts showing revenue above "+name)}
    });
    before=r;
  });
  return found;
}

function timeline(s){
  const marks=milestones(s.series),count={},accountsSeen=new Set();
  let year;
  const items=s.list.map((e,n)=>{
    let [cat,icon,title]=CATEGORY[e.form]||["company","❔",e.form||"Unknown filing"],what=describe(e);
    if(e.form==="Accounts"){
      const k=UNIT[e.unit];
      what=k&&isNum(e.revenue)&&isNum(e.profit)?`Reported revenue of ${money(e.revenue*k)} and a ${e.profit<0?"loss":"profit"} of ${money(Math.abs(e.profit*k))} for ${fy(e.y)}.`:"Accounts with missing figures or an unknown unit.";
      if(accountsSeen.has(e.y))title="Revised accounts filed";
      accountsSeen.add(e.y);
    }
    const stars=marks.get(e.raw)||[],warn=s.issues.filter(i=>i.refs.includes(e.raw));
    const cats=[cat,...(stars.length?["milestone"]:[])];
    cats.forEach(c=>count[c]=(count[c]||0)+1);
    const when=e.date?e.date.getUTCFullYear():"Undated";
    const head=when!==year?`<li class="yearmark">${year=when}</li>`:"";
    return `${head}<li class="event ${cat}${n%2?" alt":""}" data-cats="${cats.join(" ")}"><span class="icon" aria-hidden="true">${icon}</span><div class="card"><small>${e.date?day(e.date):"Date unreadable"} · FY ${fy(e.y)}</small><h3>${esc(title)}</h3><p>${esc(what)}</p>${stars.map(t=>`<span class="star">★ ${t}</span>`).join("")}${warn.map(i=>`<a class="badge ${badge(i.title).level}" href="#issue-${s.issues.indexOf(i)}" data-pin="issue-${s.issues.indexOf(i)}">${i.label}</a> `).join("")}<details><summary>Original filing ${esc(e.id)}</summary><pre>${esc(JSON.stringify(e.raw,null,2))}</pre></details></div></li>`;
  }).join("");
  const chips=[["all","All",s.list.length],["company","Company",count.company],["accounts","Accounts",count.accounts],["money","Capital and loans",count.money],["people","Directors",count.people],["milestone","Milestones",count.milestone]];
  return `<h2 id="timeline">Company timeline</h2><p class="mute">Ordered by filing date, which may differ from the date of the event. Only records in the file are shown.</p><div class="filters" role="group" aria-label="Filter timeline">${chips.map(([c,n,total])=>`<button type="button" data-cat="${c}" aria-pressed="${c==="all"}" ${total?"":"disabled"}>${n} (${total||0})</button>`).join("")}</div><ol class="timeline">${items}</ol>`;
}

function filterTimeline(cat){
  document.querySelectorAll("button[data-cat]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.cat===cat));
  let mark,shown=false;
  document.querySelectorAll(".timeline>li").forEach(li=>{
    if(li.matches(".yearmark")){mark=li;mark.hidden=true;return}
    li.hidden=cat!=="all"&&!li.dataset.cats.split(" ").includes(cat);
    if(!li.hidden)mark.hidden=false;
  });
}

function margin(f){
  if(!f||!(f.rev>0))return "";
  const m=f.pro/f.rev*100;
  return `<small class="delta mute">${m<0?"−":""}${Math.abs(m).toFixed(1)}% net margin</small>`;
}

function filterCards(level){
  document.querySelectorAll("button[data-level]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.level===level));
  document.querySelectorAll(".checks li").forEach(li=>li.hidden=level!=="all"&&!li.classList.contains(level));
}

let summaryText="";
async function copySummary(){
  let ok=false;
  try{await navigator.clipboard.writeText(summaryText);ok=true}
  catch(e){
    const box=document.createElement("textarea");box.value=summaryText;document.body.append(box);box.select();
    try{ok=document.execCommand("copy")}catch(x){}
    box.remove();
  }
  $("printhelp").textContent=ok?"Summary copied.":"Copying is blocked here. Open the page in Chrome or Safari and try again.";
}

function render(data){
  const s=analyse(data),a=s.series[0],z=s.series[s.series.length-1];
  current=data;
  const losses=s.series.filter(r=>r.fig.pro<0).map(r=>fy(r.y));
  const story=!a?"There are no usable accounts, so revenue and profit cannot be shown.":
    `Revenue was ${money(a.fig.rev)} in ${fy(a.y)} and ${money(z.fig.rev)} in ${fy(z.y)}. The latest year ended with a ${z.fig.pro<0?"loss":"profit"} of ${money(Math.abs(z.fig.pro))}. ${losses.length?"Loss years: "+losses.join(", ")+".":"No loss years in the data."}`;
  summaryText=`${s.name}\n${story}\n${s.issues.length} things to check before relying on this.${s.note?"\n"+s.note:""}`;
  const card=i=>`<span class="flag"><strong>${esc(i.title)}.</strong> ${esc(i.fix)}</span>`;
  const stat=(label,val,cls="",extra="")=>`<div class="stat"><span>${label}</span><b class="${cls}">${val}</b>${extra}</div>`;
  $("out").innerHTML=`<header class="cover"><h1>${esc(s.name)}</h1>${s.note?`<p class="note">ⓘ ${esc(s.note)}</p>`:""}${a?`<div class="facts">
    <div><span>Revenue journey</span><strong>${money(a.fig.rev)} <em>→</em> ${money(z.fig.rev)}</strong><small>${fy(a.y)} to ${fy(z.y)}</small></div>
    <div><span>Latest ${z.fig.pro<0?"loss":"profit"}</span><strong>${money(Math.abs(z.fig.pro))}</strong><small>Financial year ${fy(z.y)}</small></div>
    <div><span>Loss years</span><strong>${losses.length||"None"}</strong><small>${losses.length?losses.join(", "):"In the years with data"}</small></div></div>`:`<p class="story">${story}</p>`}<a href="#problems">${s.issues.length} things to check</a><div class="actions"><button type="button" data-action="download">Download JSON</button><button type="button" data-action="print">Print / Save as PDF</button><button type="button" data-action="copy">Copy summary</button></div><p id="printhelp" role="status"></p></header>`
  +(z?`<div class="stats" id="overview">${stat("Revenue, "+fy(z.y),money(z.fig.rev),"",yoy(s.years,z,"rev"))}${stat((z.fig.pro<0?"Loss, ":"Profit, ")+fy(z.y),money(Math.abs(z.fig.pro)),z.fig.pro<0?"loss":"good",yoy(s.years,z,"pro")+margin(z.fig))}${stat("Years with accounts",s.series.length+" of "+s.years.length)}${[["Highest revenue","rev"],["Highest profit","pro"]].map(([n,k])=>{const t=s.series.filter(r=>!r.fig.fixed).sort((p,q)=>q.fig[k]-p.fig[k])[0];return t&&t.fig[k]>0?stat(n+" year",fy(t.y),"",`<small class="delta mute">${money(t.fig[k])}</small>`):""}).join("")}</div>`:"")
  +(a?`<div id="charts"></div>`+chart("Revenue",s.years,"rev")+chart("Profit or loss",s.years,"pro")+(s.series.some(r=>r.fig.fixed)?'<p class="mute">* Unit looks wrong. Shown as filed and unverified. See the note for that year.</p>':""):"")
  +timeline(s)
  +`<h2 id="table">Year by year Analysis</h2><div class="search"><input type="search" id="q" placeholder="Search year, filing ID, director, loan, amount…" aria-label="Search the year by year table"><p class="mute" id="found" role="status"></p></div><p class="mute">Tap a badge to see what it means. <span class="badge high">High</span> <span class="badge mid">Medium</span> <span class="badge low">Low</span></p><div class="tablebox"><table class="years"><thead><tr><th scope="col">Year</th><th scope="col">Revenue</th><th scope="col">Profit or loss</th><th scope="col">What happened</th></tr></thead><tbody>${s.years.map(r=>{
    const notes=s.issues.filter(i=>i.year===r.y),f=r.fig,star=f?.fixed?" *":"";
    const events=r.events.map(e=>`<div>${esc(describe(e))}</div>`).join("")||`<div class="mute">${f?"No other events":"No filings in this data"}</div>`;
    const filed=r.events.concat(r.accounts);
    const ids=[...new Set(filed.map(x=>x.id))].join(", ");
    const find=[fy(r.y),f?money(f.rev)+" "+money(f.pro):"no accounts",...filed.flatMap(x=>[...Object.values(x).filter(v=>typeof v!=="object"),...[].concat(x.directors||[]),x.date?day(x.date):""]),...r.events.map(describe),...notes.map(i=>badge(i.title).label+" "+i.title+" "+i.fix)].join(" ").toLowerCase().replace(/,/g,"");
    return `<tr id="row-${r.y}" data-find="${esc(find)}"><th scope="row">${fy(r.y)}<span class="badges">${notes.map(i=>`<a class="badge ${badge(i.title).level}" href="#issue-${s.issues.indexOf(i)}" data-pin="issue-${s.issues.indexOf(i)}">${badge(i.title).label}</a>`).join("")}${f?"":`<a class="badge high" href="#problems" data-pin="issue-${s.issues.findIndex(i=>i.title.startsWith("No usable accounts"))}">No accounts</a>`}</span></th><td data-label="Revenue"><span>${f?money(f.rev)+star:"No data"}${yoy(s.years,r,"rev")}${f?.guess?`<small class="delta loss">Suspected, unverified: ${money(f.guess.rev)}</small>`:""}</span></td><td data-label="Profit or loss" class="${f?.pro<0?"loss":""}"><span>${f?money(f.pro)+star:"No data"}${yoy(s.years,r,"pro")}${margin(f)}${f?.guess?`<small class="delta loss">Suspected, unverified: ${money(f.guess.pro)}</small>`:""}</span></td><td>${events}${ids?`<small class="mute src">Source filings: ${esc(ids)}</small>`:""}${notes.length?`<details><summary>${notes.length} to check</summary>${notes.map(card).join("")}</details>`:""}</td></tr>`;
  }).join("")}</tbody></table></div>`
  +`<h2 id="problems">Things to check <span class="count">${s.issues.length}</span></h2>${s.issues.length?`<div class="filters" role="group" aria-label="Filter by severity">${[["all","All"],["high","High"],["mid","Medium"],["low","Low"]].map(([level,name])=>{const n=level==="all"?s.issues.length:s.issues.filter(i=>badge(i.title).level===level).length;return `<button type="button" data-level="${level}" aria-pressed="${level==="all"}" ${n?"":"disabled"}>${name} (${n})</button>`}).join("")}</div><ul class="checks">${s.issues.map((i,n)=>`<li id="issue-${n}" class="${badge(i.title).level}"><div class="chips"><span class="tag">${i.year===null?"All years":fy(i.year)}</span><span class="badge ${badge(i.title).level}">${badge(i.title).label} · ${{high:"High",mid:"Medium",low:"Low"}[badge(i.title).level]}</span></div><h3>${esc(i.title)}</h3><p class="why">${esc(i.why)}</p><p><strong>How we handled it</strong>${esc(i.fix)}</p><p><strong>What to verify</strong>${esc(i.action)}</p><details><summary>Original filing data</summary><pre>${i.refs.length?esc(i.refs.map(x=>JSON.stringify(x,null,1)).join("\n")):"No filing for this in the file."}</pre></details>${i.year===null?"":`<a class="back" href="#row-${i.year}" data-pin="row-${i.year}">↑ Back to ${fy(i.year)} in the table</a>`}</li>`).join("")}</ul>`:"<p>Our checks found no problems. This does not replace an audit.</p>"}`;
}

function search(text){
  const q=text.trim().toLowerCase().replace(/,/g,"");
  let n=0;
  document.querySelectorAll("tr[data-find]").forEach(row=>{
    row.hidden=!row.dataset.find.includes(q);
    if(!row.hidden)n++;
  });
  $("found").textContent=!q?"":n?`Found in ${n} ${n===1?"year":"years"}.`:"Nothing found. Try a year, a filing ID such as S1190, or a name.";
}
$("out").addEventListener("input",e=>{if(e.target.id==="q")search(e.target.value)});

// Highlights one year; picking it again clears the highlight.
function pickSlice(box,row){
  const again=row.getAttribute("aria-pressed")==="true";
  box.querySelectorAll("li[data-i]").forEach(li=>li.setAttribute("aria-pressed",!again&&li===row));
  let chosen;
  box.querySelectorAll(".pie [data-i]").forEach(s=>{
    const on=!again&&s.dataset.i===row.dataset.i;
    s.classList.toggle("on",on);
    if(on)chosen=s;
  });
  chosen?.parentNode.append(chosen); // drawn last, so its outline sits on top
  box.classList.toggle("one",!!chosen);
  const part=s=>row.querySelector(s).textContent;
  box.querySelector(".picked").innerHTML=again?"Tap a slice or a year":`${esc(part("span"))}<strong>${esc(part("b"))}</strong>${esc(part("small"))}`;
}
$("out").addEventListener("keydown",e=>{
  const row=e.target.closest("li[data-i]");
  if(row&&(e.key==="Enter"||e.key===" ")){e.preventDefault();pickSlice(row.closest(".pies"),row)}
});

$("out").addEventListener("click",e=>{
  const row=e.target.closest("li[data-i]");
  if(row)return pickSlice(row.closest(".pies"),row);
  const slice=e.target.closest(".pie [data-i]");
  if(slice){
    const box=slice.closest(".pies");
    return pickSlice(box,box.querySelector(`li[data-i="${slice.dataset.i}"]`));
  }
  const pin=e.target.closest("a[data-pin]");
  if(pin){
    const target=$(pin.dataset.pin);if(!target)return;
    e.preventDefault();
    if(target.hidden){
      if(target.matches("li"))filterCards("all");
      else{$("q").value="";search("")}
    }
    document.querySelectorAll(".pinned").forEach(x=>x.classList.remove("pinned"));
    void target.offsetWidth; // restarts the animation on a repeat tap
    target.classList.add("pinned");
    target.scrollIntoView({block:"center",behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth"});
    return;
  }
  const action=e.target.closest("button[data-action]")?.dataset.action;
  if(action==="copy")return copySummary();
  const cat=e.target.closest("button[data-cat]");
  if(cat)return filterTimeline(cat.dataset.cat);
  const chip=e.target.closest("button[data-level]");
  if(chip)return filterCards(chip.dataset.level);
  if(action==="print"){
    let opened=false;
    addEventListener("beforeprint",()=>opened=true,{once:true});
    print();
    setTimeout(()=>{$("printhelp").textContent=opened?"":"Printing is blocked here. Open the page in Chrome or Safari, then try again."},800);
    return;
  }
  if(action==="download"){
    const link=document.createElement("a");
    link.href=URL.createObjectURL(new Blob([originalText],{type:"application/json"}));
    link.download="filings.json";link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
    return;
  }
  const b=e.target.closest("button[data-type]");if(!b)return;
  const box=b.closest(".chart");
  box.querySelectorAll("button[data-type]").forEach(x=>x.setAttribute("aria-pressed",x===b));
  box.querySelectorAll("[data-view]").forEach(v=>v.hidden=v.dataset.view!==b.dataset.type);
});

const root=document.documentElement;
const systemDark=matchMedia("(prefers-color-scheme: dark)");
const isDark=()=>root.dataset.theme?root.dataset.theme==="dark":systemDark.matches;
const label=()=>$("theme").textContent=isDark()?"☀ Light mode":"☾ Dark mode";
try{const saved=localStorage.getItem("theme");if(saved==="light"||saved==="dark")root.dataset.theme=saved}catch(e){}
$("theme").onclick=()=>{
  root.dataset.theme=isDark()?"light":"dark";
  try{localStorage.setItem("theme",root.dataset.theme)}catch(e){}
  label();
};
systemDark.addEventListener("change",label);
label();

let current,originalText=$("sample").textContent;
const sample=JSON.parse($("sample").textContent);
function load(text){
  $("err").textContent="";
  try{
    if(!text.trim())throw Error("Nothing to read. Choose a file or paste JSON.");
    if(text.length>2e6)throw Error("The input is over 2 MB. Use a smaller file.");
    render(JSON.parse(text));originalText=text;scrollTo(0,0);
  }catch(e){$("err").textContent=e instanceof SyntaxError?"This is not valid JSON. Check for a missing comma, quote or bracket.":e.message}
}
$("go").onclick=()=>load($("text").value);
$("file").onchange=async e=>{const f=e.target.files[0];if(!f)return;if(f.size>2e6)return $("err").textContent="The file is over 2 MB. Use a smaller file.";load(await f.text());e.target.value=""};
$("reset").onclick=()=>{$("err").textContent="";render(sample);originalText=$("sample").textContent;scrollTo(0,0)};
render(sample);

// Menu: a pill slides to the section you clicked or scrolled to.
const menu=document.querySelector("nav"),links=[...menu.querySelectorAll("a")],pill=document.createElement("span");
pill.className="pill";pill.setAttribute("aria-hidden","true");menu.prepend(pill);
const section=a=>{const el=$(a.hash.slice(1));return el&&el.id==="charts"?el.nextElementSibling:el};
let active,hold=0;

function setActive(a){
  if(!a)return;
  active=a;
  links.forEach(x=>x===a?x.setAttribute("aria-current","true"):x.removeAttribute("aria-current"));
  pill.style.width=a.offsetWidth+"px";pill.style.transform=`translateX(${a.offsetLeft}px)`;
}

links.forEach(a=>a.addEventListener("click",()=>{
  hold=Date.now()+1200; // keeps the pill still while the page scrolls there
  setActive(a);
  if(a.hash==="#load")$("load").open=true;
  const target=section(a);
  if(target){target.classList.remove("flash");void target.offsetWidth;target.classList.add("flash")}
}));

function follow(){
  if(Date.now()<hold)return;
  const end=innerHeight+scrollY>=document.documentElement.scrollHeight-4;
  setActive(end?links[links.length-1]:links.filter(a=>section(a)?.getBoundingClientRect().top<=140).pop()||links[0]);
}
addEventListener("scroll",follow,{passive:true});
addEventListener("resize",()=>setActive(active));
document.fonts?.ready.then(()=>setActive(active));
setActive(links[0]);
