const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const {spawnSync}=require('node:child_process')
const {createDots}=require('./dots.cjs')

function fixture(t){
  const home=fs.mkdtempSync(path.join(os.tmpdir(),'dots-'))
  const base=path.join(home,'.dot-gallery')
  const events=[]
  const bridge=createDots(state=>events.push(state),home)
  t.after(()=>{bridge.close();fs.rmSync(home,{recursive:true,force:true})})
  function report(...args){
    const result=spawnSync(process.platform==='win32'?'python':'python3',
      [path.join(__dirname,'skill','dot-gallery','report.py'),...args],
      {env:{...process.env,HOME:home,USERPROFILE:home},encoding:'utf8'})
    assert.ifError(result.error)
    return result.status
  }
  return {home,base,events,bridge,report}
}

test('only opt-in accepts updates, watches later changes, survives restart and clears on disable', async t=>{
  const {home,base,events,bridge,report}=fixture(t)
  assert.deepEqual(bridge.getDots(),{enabled:false,tasks:[]})
  assert.equal(report('first','working','Draft'),2)
  assert(!fs.existsSync(base))
  assert.throws(()=>bridge.setDots('false'))
  assert.deepEqual(bridge.setDots(true),{enabled:true,tasks:[]})
  assert.equal(report('first','working','Draft'),0)
  for(let i=0;i<40 && !events.at(-1).tasks.length;i++)await new Promise(r=>setTimeout(r,100))
  assert.equal(events.at(-1).tasks[0].status,'working')
  assert.equal(report('first','approval','Review'),0)
  assert.equal(report('second','completed','Other'),0)
  assert.equal(report('../unsafe','working','Escape'),2)
  assert.equal(report('second','bad','Invalid'),2)
  assert.equal(report('second','approval','a'.repeat(97)),2)
  bridge.close()
  const next=createDots(undefined,home)
  t.after(next.close)
  assert.deepEqual(next.getDots().tasks.map(x=>x.status),['completed','approval'])
  assert.deepEqual(next.setDots(false),{enabled:false,tasks:[]})
  assert.deepEqual(fs.readdirSync(base),[])
  assert.equal(report('third','working','Draft'),2)
})

test('bounded input, stale tasks, expiry, malformed entries and invalid timestamps',t=>{
  const {base,bridge}=fixture(t)
  bridge.setDots(true)
  const write=(id,patch)=>fs.writeFileSync(path.join(base,'task-'+id+'.json'),JSON.stringify({
    id,title:'Test',status:'working',updatedAt:Date.now(),...patch
  }))
  write('stale',{updatedAt:Date.now()-901000})
  write('old',{updatedAt:Date.now()-86401000})
  write('future',{updatedAt:Date.now()+60000})
  write('other',{id:'mismatch'})
  write('oversize',{extra:'a'.repeat(2048)})
  write('bad',{title:'bad\ntext'})
  write('wrong',{status:'unknown'})
  fs.writeFileSync(path.join(base,'task-json.json'),'{')
  assert.deepEqual(bridge.getDots().tasks.map(x=>x.status),['interrupted'])
  assert(!fs.existsSync(path.join(base,'task-old.json')))
  for(let i=0;i<40;i++)write('live'+i,{})
  assert.equal(bridge.getDots().tasks.length,32)
})
