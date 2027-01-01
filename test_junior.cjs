const assert=require('node:assert/strict'),fs=require('node:fs')
const src=fs.readFileSync('custom_components/ps5_guardian/parent-086.js','utf8')
const part=src.slice(src.indexOf('const update=()=>{'),src.indexOf('const tour=document.createElement'))
const els={},find=k=>els[k]??=( {classList:{toggle(){}}} )
const form={querySelector:find,querySelectorAll:()=>[]}
const fields=Object.fromEntries('child enabled cap breaks play rest enforce mode child_phone junior_browser junior_voice junior_screen parent_phone'.split(' ').map(k=>[k,{value:'',checked:false,selectedOptions:[{textContent:'Test'}]}]))
fields.mode.value='shared'
const d={child:'',bonus:0,cap:60}
const refresh=Function('d','form','fields',part+';return ()=>{togglePhone();update()}').call({find},d,form,fields)
refresh()
assert.equal(fields.enabled.disabled,true)
assert.equal(find('#jrPhone').textContent,'Brak dostępu')
fields.child.value='test'
refresh()
assert.equal(find('#jrPhone').textContent,'Test')
assert.equal(find('#jrHub').textContent,'Cast · Test')
assert.equal(find('#rewards').hidden,true)
assert.equal(find('footer button').disabled,false)
fields.enabled.checked=true
refresh()
assert.equal(find('#rewards').hidden,false)
fields.cap.value=0
refresh()
assert.equal(find('footer button').disabled,true)
fields.child_phone.value='old'
fields.child.value=''
refresh()
assert.equal(fields.child_phone.value,'')
assert.equal(fields.enabled.checked,false)
assert.equal(find('#rewards').hidden,true)
assert.equal(find('footer button').disabled,false)
console.log('Junior access, rewards, clearing stale routes OK')
