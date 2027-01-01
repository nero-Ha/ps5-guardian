const fs=require("node:fs"),assert=require("node:assert/strict")
const src=fs.readFileSync("custom_components/ps5_guardian/parent-086.js","utf8")
const times=require("node:vm").runInNewContext(src.slice(src.indexOf("function liveTimes"),src.indexOf("function controlView"))+";liveTimes")
const sample={power:"on",signal:"game",counts:[60.3,0,60.3],balances:[120,180,120],playing_slots:[1]}
for(let i=0;i<=10;i++){
 const clock=times(sample,i)
 assert.equal(clock.left.join(),[120-i,180,120-i].join())
 assert.equal(clock.counts[0],60+i)
}
for(const signal of ["idle","uncertain","gap","off"])assert.equal(times({...sample,signal},5).left[0],120)
assert.equal(times({...sample,signal:"unassigned",playing_slots:[]},5).left.join(),"115,180,120")
assert.equal(times({...sample,balances:[1,180,1]},5).left[0],0)
assert.equal(times(sample,30).left[0],100)
assert.equal(times(sample,30).stale,true)
console.log("Live countdown checks passed")
