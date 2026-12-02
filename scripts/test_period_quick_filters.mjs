import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source=fs.readFileSync(new URL("../legacy/js/app.js",import.meta.url),"utf8");
function extract(name){
  const start=source.indexOf("function "+name+"(");
  assert.notEqual(start,-1,"missing "+name);
  const end=source.indexOf("\n}",start);
  assert.notEqual(end,-1,"unterminated "+name);
  return source.slice(start,end+2);
}
const iso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const range=new Function("lday",extract("calculateFactoryPeriodRange")+";return calculateFactoryPeriodRange;")(iso);

test("public window period-range API avoids global-binding recursion",()=>{
  const start=source.indexOf("function calculateFactoryPeriodRange(");
  const end=source.indexOf("const prs=",start);
  assert.notEqual(start,-1,"missing internal implementation");
  assert.notEqual(end,-1,"missing public export boundary");
  const context=vm.createContext({Date,Map,lday:iso});
  const apos=String.fromCharCode(39);
  vm.runInContext("window=globalThis;" + String.fromCharCode(10) + source.slice(start,end),context);
  const monthCall="window.factoryPeriodRange("+apos+"m"+apos+",0)";
  const weekCall="window.factoryPeriodRange("+apos+"w"+apos+",1)";
  const monthResult=Array.from(vm.runInContext(monthCall,context));
  const weekResult=Array.from(vm.runInContext(weekCall,context));
  assert.equal(monthResult.length,2);
  assert.match(monthResult[0],/^\d{4}-\d{2}-01$/);
  assert.match(monthResult[1],/^\d{4}-\d{2}-\d{2}$/);
  assert.equal(monthResult[0].slice(0,7),monthResult[1].slice(0,7));
  assert.equal(weekResult.length,2);
  assert.equal((Date.parse(weekResult[1])-Date.parse(weekResult[0]))/86400000,6);
});

test("month preset walks current month then previous complete calendar months",()=>{
  const now=new Date(2026,10,29,12);
  assert.deepEqual(range("m",0,now),["2026-11-01","2026-11-29"]);
  assert.deepEqual(range("m",1,now),["2026-10-01","2026-10-31"]);
  assert.deepEqual(range("m",2,now),["2026-09-01","2026-09-30"]);
});
test("month preset handles year boundaries and leap February",()=>{
  assert.deepEqual(range("m",1,new Date(2027,0,5,12)),["2026-12-01","2026-12-31"]);
  assert.deepEqual(range("m",1,new Date(2028,2,5,12)),["2028-02-01","2028-02-29"]);
});
test("week preset walks backward in contiguous non-overlapping seven-day blocks",()=>{
  const now=new Date(2026,10,29,12);
  assert.deepEqual(range("w",0,now),["2026-11-23","2026-11-29"]);
  assert.deepEqual(range("w",1,now),["2026-11-16","2026-11-22"]);
  assert.deepEqual(range("w",2,now),["2026-11-09","2026-11-15"]);
});


test("day preset cycles to previous calendar days",()=>{
  const now=new Date(2026,10,29,12);
  assert.deepEqual(range("d",0,now),["2026-11-29","2026-11-29"]);
  assert.deepEqual(range("d",1,now),["2026-11-28","2026-11-28"]);
});
\ntest("year preset selects current year to date then previous complete calendar years",()=>{
  const now=new Date(2026,10,29,12);
  assert.deepEqual(range("y",0,now),["2026-01-01","2026-11-29"]);
  assert.deepEqual(range("y",1,now),["2025-01-01","2025-12-31"]);
  assert.deepEqual(range("y",2,now),["2024-01-01","2024-12-31"]);
});

test("cycle advances only when the same preset is pressed again",()=>{
  const now=new Date(2026,10,29,12);
  const rangeAt=(kind,offset)=>range(kind,offset,now);
  const helpers=new Function("rng",
    "const FACTORY_PERIOD_CYCLES=new Map();"+
    extract("factoryCyclePeriod")+extract("factoryPeriodOffset")+
    "return {factoryCyclePeriod,factoryPeriodOffset};"
  )(rangeAt);
  assert.deepEqual(helpers.factoryCyclePeriod("shared","m"),["2026-11-01","2026-11-29"]);
  assert.deepEqual(helpers.factoryCyclePeriod("shared","m"),["2026-10-01","2026-10-31"]);
  assert.equal(helpers.factoryPeriodOffset("shared","m"),1);
  assert.deepEqual(helpers.factoryCyclePeriod("shared","w"),["2026-11-23","2026-11-29"]);
  assert.equal(helpers.factoryPeriodOffset("shared","w"),0);
  assert.deepEqual(helpers.factoryCyclePeriod("reports","y"),["2026-01-01","2026-11-29"]);
  assert.deepEqual(helpers.factoryCyclePeriod("reports","y"),["2025-01-01","2025-12-31"]);
  assert.equal(helpers.factoryPeriodOffset("reports","y"),1);
  assert.deepEqual(helpers.factoryCyclePeriod("home","y"),["2026-01-01","2026-11-29"]);
  assert.deepEqual(helpers.factoryCyclePeriod("home","y"),["2025-01-01","2025-12-31"]);
  assert.equal(helpers.factoryPeriodOffset("home","y"),1);
  assert.deepEqual(helpers.factoryCyclePeriod("dashboard","y"),["2026-01-01","2026-11-29"]);
  assert.equal(helpers.factoryPeriodOffset("dashboard","y"),0);
});
