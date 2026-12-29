// Run with: node --test
const test=require("node:test"),assert=require("node:assert"),fs=require("node:fs"),path=require("node:path");
const read=f=>fs.readFileSync(path.join(__dirname,"..",f),"utf8");
const {analyse,parseDate}=new Function(read("story.js")+"return {analyse,parseDate}")();
const sample=JSON.parse(read("filings.json")),today=new Date("2026-12-28");
const run=(filings,t=today)=>analyse({filings},t);
const acc=(id,y,revenue,extra={})=>({id,form:"Accounts",filed:`${y+1}-10-01`,financial_year:`${y}-${String(y+1).slice(2)}`,unit:"lakhs",revenue,profit:1,...extra});
const has=(s,re)=>s.issues.some(i=>re.test(i.title));
const year=(s,y)=>s.years.find(r=>r.y===y);

test("sample: every known problem is found",()=>{
  const s=analyse(sample,today);
  for(const re of [/S1081 appears twice/,/S1081 uses a different date/,/2021-22 were filed 2 times/,/2019-20 were filed on/,/2023-24.*wrong unit/,/repaid.*before/,/No usable accounts for 2020-21, 2025-26/,/No annual return/])assert.ok(has(s,re),String(re));
});
test("units converted; suspect value kept apart",()=>{
  const s=analyse(sample,today);
  assert.equal(+year(s,2016).fig.rev.toFixed(1),18.4);
  assert.equal(year(s,2022).fig.rev,638);
  assert.equal(year(s,2023).fig.rev,8.91);
  assert.equal(Math.round(year(s,2023).fig.guess.rev),891);
});
test("revised accounts: latest wins",()=>assert.equal(year(analyse(sample,today),2021).fig.id,"S1171"));
test("input is not changed",()=>{const copy=JSON.stringify(sample);analyse(sample,today);assert.equal(JSON.stringify(sample),copy)});
test("dates",()=>{assert.ok(parseDate("29/10/2019"));assert.equal(parseDate("2019-02-30"),null);assert.equal(parseDate("soon"),null)});
test("conflicting IDs, bad year, missing value, unknown type",()=>{
  const s=run([acc("A",2020,5),acc("A",2021,6),acc("B",2022,null),{id:"C",form:"Merger",filed:"2022-01-01",financial_year:"2022-25"}]);
  for(const re of [/share the ID A/,/B has a missing figure/,/unsupported/,/invalid financial year/])assert.ok(has(s,re),String(re));
});
test("unmatched loan",()=>assert.ok(has(run([{id:"L",form:"Loan repaid",filed:"2022-01-01",lender:"X",amount_inr:1}]),/no matching loan/)));
test("bad input gives clear errors",()=>{for(const d of [null,{},{filings:[]},{filings:Array(3001).fill({})}])assert.throws(()=>analyse(d),/filings|3,000/)});
