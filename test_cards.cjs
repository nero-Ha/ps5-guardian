const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const src=fs.readFileSync('custom_components/ps5_guardian/guardian-time-card.js','utf8')
const registry=new Map(),window={}
const ctx={window,HTMLElement:class{},customElements:{get:k=>registry.get(k),define:(k,c)=>registry.set(k,c)}}
for(let n=0;n<2;n++)vm.runInNewContext(src.slice(src.indexOf("class GuardianTimeCard")), {...ctx})
assert.equal(registry.size,3)
assert.equal(window.customCards.length,3)
for(const {type,name} of window.customCards){
 const Card=registry.get(type),tile={dataset:{}}
 Card.prototype.setConfig.call({constructor:Card,shadowRoot:{querySelector:()=>tile}},Card.getStubConfig())
 assert.equal(tile.dataset.layout,Card.layout)
 console.log(name,Card.layout)
}
