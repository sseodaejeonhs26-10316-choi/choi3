const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.join(__dirname, '..');
const context = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(root,'data.js'),'utf8'),context);
vm.runInContext(fs.readFileSync(path.join(root,'comparison.js'),'utf8'),context);
vm.runInContext(`
const number = (value,digits=0)=>value.toLocaleString('ko-KR',{minimumFractionDigits:digits,maximumFractionDigits:digits});
const testMetric = {label:'인구당 도로연장',unit:'km/천 명',value:r=>r.value};
`,context);
const run = source=>vm.runInContext(source,context);
assert.match(run("describeDifference({id:'a',name:'가',value:20},{id:'b',name:'나',value:10},testMetric)"),/10\.00.*나 기준 100\.0%/);
assert.match(run("describeDifference({id:'a',name:'가',value:10},{id:'b',name:'나',value:20},testMetric)"),/^나의.*가 기준 100\.0%/);
assert.match(run("describeDifference({id:'a',name:'가',value:10},{id:'b',name:'나',value:10},testMetric)"),/값이 같아요/);
assert.match(run("describeDifference({id:'a',name:'가',value:10},{id:'a',name:'가',value:10},testMetric)"),/같은 지역/);
assert.match(run("describeDifference({id:'a',name:'가',value:10.0001},{id:'b',name:'나',value:10},testMetric)"),/0\.01 미만.*0\.1% 미만/);
assert.doesNotMatch(run("describeDifference({id:'a',name:'가',value:10},{id:'b',name:'나',value:0},testMetric)"),/Infinity|NaN|%/);
for (const invalid of ['null','[]','{}','{version:2}','"wrong"']) {
  assert.equal(run(`validateViewState(${invalid},['seoul'],['area'])`),null);
}
assert.equal(run("JSON.stringify(validateViewState({version:1,metric:'bad',selectedId:'bad',compareA:'seoul',compareB:'bad',ascending:'false'},['seoul'],['area']))"),'{"compareA":"seoul"}');
assert.equal(run("JSON.stringify(validateViewState({version:1,metric:'area',selectedId:'seoul',compareA:'seoul',compareB:'seoul',ascending:false},['seoul'],['area']))"),'{"metric":"area","selectedId":"seoul","compareA":"seoul","compareB":"seoul","ascending":false}');
assert.equal(run(`ROAD_DATA.regions.every(a=>ROAD_DATA.regions.every(b=>['area','population','cars'].every(key=>{
 const item = {label:key,unit:'km',value:r=>r.road/r[key]};
 return !/NaN|Infinity/.test(describeDifference(a,b,item));
})))`),true);
console.log('Comparison arithmetic, edge cases, persisted-state validation and all 867 region/metric pairs: OK');
