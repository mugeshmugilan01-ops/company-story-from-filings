// Data rules: reads filings, finds problems, builds the story. No page access.
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const UNIT={rupees:1e-5,lakhs:1,crores:100};
const isNum=v=>typeof v==="number"&&isFinite(v);
const fy=y=>y+"-"+String((y+1)%100).padStart(2,"0");
const money=l=>{const a=Math.abs(l),s=l<0?"−":"";return s+"₹"+(a>=100?+(a/100).toFixed(2)+" crore":+a.toFixed(2)+" lakh")};
const rupees=r=>isNum(r)?money(r/1e5):"an unknown amount";
const day=d=>d.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});

function parseDate(s){
  let m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(s),y,mo,d;
  if(m)[,y,mo,d]=m;else if(m=/^(\d\d)\/(\d\d)\/(\d{4})$/.exec(s))[,d,mo,y]=m;else return null;
  const t=new Date(Date.UTC(y,mo-1,d));
  return y>=1900&&y<=2100&&t.getUTCMonth()==mo-1&&t.getUTCDate()==d?t:null;
}

// Pure logic: raw JSON in, story and problems out.
function analyse(data,today=new Date()){
  if(!data||!Array.isArray(data.filings))throw Error('The file needs a "filings" list.');
  if(!data.filings.length)throw Error("The filings list is empty, so there is no story to show.");
  if(data.filings.length>3000)throw Error("This page handles up to 3,000 filings. Split the file and try again.");
  const issues=[],seen=new Map(),ids=new Set(),list=[],years=new Map();
  const flag=(year,title,fix)=>issues.push({year,title,fix});
  const get=y=>years.get(y)||years.set(y,{y,events:[],accounts:[]}).get(y);

  data.filings.forEach((raw,i)=>{
    if(!raw||typeof raw!=="object")return flag(null,`Entry ${i+1} is not a filing`,"Left out.");
    const date=parseDate(raw.filed),id=raw.id??`entry ${i+1}`;
    const m=/^(\d{4})-(\d\d)$/.exec(raw.financial_year||"");
    let y=m&&(+m[1]+1)%100==+m[2]&&+m[1]>=1900&&+m[1]<=2100?+m[1]:null;
    if(y===null&&date)y=date.getUTCFullYear()-(date.getUTCMonth()<3?1:0);
    if(y===null)return flag(null,`${id} has no usable date or year`,"Left out of the story.");
    const key=JSON.stringify({...raw,filed:date?+date:raw.filed},Object.keys({...raw}).sort());
    if(seen.has(key))return flag(y,`${id} appears twice`,"Counted once. The copies match after reading both date formats.");
    seen.set(key,1);
    if(ids.has(id))flag(y,`Two different filings share the ID ${id}`,"Kept both. Check them against the MCA documents.");
    ids.add(id);
    if(!date)flag(y,`${id} has an unreadable filing date`,"Placed by financial year only.");
    else if(date>today)flag(y,`${id} is dated in the future`,"Shown, but check the date.");
    else if(typeof raw.filed==="string"&&raw.filed.includes("/"))flag(y,`${id} uses a different date format`,"Read as day/month/year.");
    const f={...raw,id,date,y};list.push(f);
    if(f.form==="Accounts"){
      const k=UNIT[f.unit];
      if(!k||!isNum(f.revenue)||!isNum(f.profit))return flag(y,`${id} has a missing figure or unknown unit`,"Left out of the charts. No value is guessed.");
      get(y).accounts.push({...f,rev:f.revenue*k,pro:f.profit*k});
    }else get(y).events.push(f);
  });

  const series=[];
  [...years.values()].sort((a,b)=>a.y-b.y).forEach(r=>{
    const a=r.accounts.sort((p,q)=>(p.date||0)-(q.date||0));
    if(!a.length)return;
    r.fig=a[a.length-1];series.push(r);
    if(a.length>1)flag(r.y,`Accounts for ${fy(r.y)} were filed ${a.length} times`,`Using the latest (${r.fig.id}): revenue ${money(r.fig.rev)}, profit ${money(r.fig.pro)}. First filed: ${money(a[0].rev)} and ${money(a[0].pro)}.`);
    const first=a[0].date,due=Date.UTC(r.y+1,9,31);
    if(first&&first>due)flag(r.y,`Accounts for ${fy(r.y)} were filed on ${day(first)}, after the usual 30 October`,r.y===2019?"This may not be a default: deadlines for 2019-20 were extended for COVID. Check the extension that applied.":"Check for late fees or an approved extension.");
  });

  // Likely unit mistake: 20x away from nearby years, and 100x explains it.
  const original=series.map(r=>r.fig.rev);
  series.forEach((r,i)=>{
    const near=original.slice(Math.max(0,i-2),i+3).filter((v,j)=>j+Math.max(0,i-2)!==i&&v>0).sort((a,b)=>a-b);
    if(near.length<2||!(original[i]>0))return;
    const n=near.length,med=(near[(n-1)>>1]+near[n>>1])/2;
    for(const k of [100,.01]){
      const v=original[i]*k;
      if((k>1?med/original[i]:original[i]/med)>20&&v>med/3&&v<med*3){
        flag(r.y,`${fy(r.y)} figures look like they carry the wrong unit`,`Filed as ${r.fig.revenue} ${r.fig.unit} revenue. Shown as ${money(v)}, which fits the years around it. This is our correction, so confirm it in the original document.`);
        r.fig.rev*=k;r.fig.pro*=k;r.fig.fixed=true;break;
      }
    }
  });

  const loans=list.filter(f=>f.form==="Loan registered"),used=new Set();
  list.filter(f=>f.form==="Loan repaid").forEach(p=>{
    const l=loans.find(x=>!used.has(x)&&x.lender===p.lender&&x.amount_inr===p.amount_inr);
    if(!l)return flag(p.y,`A repayment to ${p.lender} has no matching loan`,"Shown as filed. Search for the charge record.");
    used.add(l);
    if(p.date&&l.date&&p.date<l.date)flag(p.y,`Loan shows as repaid (${day(p.date)}) before it was registered (${day(l.date)})`,"One date is probably wrong. We have not changed it or assumed the loan is closed. Check the charge documents.");
  });

  const start=Math.min(...years.keys()),now=today.getUTCFullYear();
  const lastDue=today>Date.UTC(now,9,31)?now-1:now-2;
  const noAcc=[],noRet=[];
  for(let y=start;y<=lastDue;y++){
    if(!years.get(y)?.accounts.length){noAcc.push(fy(y));get(y)}
    if(!years.get(y)?.events.some(e=>e.form==="Annual return"))noRet.push(fy(y));
  }
  if(noAcc.length)flag(null,`No usable accounts for ${noAcc.join(", ")}`,"Left blank in the charts. They may be unfiled or missing from this data, so check MCA.");
  if(noRet.length)flag(null,`No annual return for ${noRet.join(", ")}`,"Ownership changes in these years may not show. Check MCA.");

  return {name:data.company||"Unnamed company",note:data.note,issues,series,years:[...years.values()].sort((a,b)=>a.y-b.y)};
}

function describe(e){
  switch(e.form){
    case"Incorporation":return `Company started on ${e.date?day(e.date):"an unknown date"} with ${rupees(e.capital_inr)} capital. Directors: ${[].concat(e.directors||"not listed").join(", ")}.`;
    case"Share allotment":return `Raised ${rupees(e.raised_inr)} by issuing ${isNum(e.shares)?e.shares.toLocaleString("en-IN"):"new"} shares.`;
    case"Loan registered":return `Loan of ${rupees(e.amount_inr)} from ${e.lender} registered.`;
    case"Loan repaid":return `Loan of ${rupees(e.amount_inr)} from ${e.lender} marked repaid, dated ${e.date?day(e.date):"unknown"}.`;
    case"Director joined":return `${e.name} joined as director.`;
    case"Director left":return `${e.name} stopped being a director.`;
    case"Annual return":return `Annual return: ${e.shareholders??"unknown number of"} shareholders.`;
    default:return `${e.form||"Unknown form"} filed.`;
  }
}

