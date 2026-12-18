const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const statuses = new Set(['working','approval','completed','interrupted'])
const filePattern = /^task-([a-z0-9][a-z0-9_-]{0,47})\.json$/
const maxAge = 86400000
const stale = 900000

function regular(file, maxSize){
  const s = fs.lstatSync(file,{throwIfNoEntry:false})
  return s && s.isFile() && s.nlink===1 && s.size<=maxSize
}

function createDots(onChange=()=>{}, home=os.homedir()){
  const base=path.join(home,'.dot-gallery')
  const marker=path.join(base,'enabled')
  let timer, previous
  function ready(){
    return fs.lstatSync(base,{throwIfNoEntry:false})?.isDirectory()
  }
  function enabled(){
    return ready() && regular(marker,2) && fs.readFileSync(marker,'utf8')==='1'
  }
  function collect(clear=false){
    const now=Date.now(), tasks=[]
    const dir=fs.opendirSync(base)
    try {
      for(let i=0; i<128 && tasks.length<32; i++){
        const entry=dir.readSync()
        if(!entry) break
        const match=filePattern.exec(entry.name)
        if(!entry.isFile() || !match)continue
        const file=path.join(base,entry.name)
        try {
          if(clear){fs.unlinkSync(file);continue}
          if(!regular(file,2048))continue
          const {id,title,status,updatedAt}=JSON.parse(fs.readFileSync(file,'utf8'))
          if(id!==match[1] || typeof title!=='string' || !title.trim() ||
            [...title].length>96 || /[\p{Cc}\p{Cf}]/u.test(title) ||
            !statuses.has(status) || !Number.isSafeInteger(updatedAt) || updatedAt>now+5000)continue
          const age=now-updatedAt
          if(age>=maxAge){fs.unlinkSync(file);continue}
          const expired=age>=stale && (status==='working'||status==='approval')
          tasks.push({id,title:title.trim(),status:expired?'interrupted':status,updatedAt})
        } catch { /* Ignore incomplete or invalid individual updates. */ }
      }
    } finally {dir.closeSync()}
    return tasks.sort((a,b)=>b.updatedAt-a.updatedAt || a.id.localeCompare(b.id))
  }
  function getDots(){
    return enabled() ? {enabled:true,tasks:collect()} : {enabled:false,tasks:[]}
  }
  function close(){
    clearInterval(timer)
    timer=undefined
  }
  function poll(){
    const state=getDots()
    if(!state.enabled)close()
    const snapshot=JSON.stringify(state)
    if(snapshot!==previous){
      previous=snapshot
      onChange(state)
    }
    return state
  }
  function start(){
    if(!timer)timer=setInterval(()=>{
      try {poll()} catch { /* Retry if the inbox is temporarily unavailable. */ }
    },1500).unref()
  }
  function setDots(value){
    if(typeof value!=='boolean')throw new TypeError('Expected a boolean')
    if(value){
      if(!ready())fs.mkdirSync(base,{mode:0o700})
      if(!enabled()){
        collect(true)
        fs.writeFileSync(marker,'1',{flag:'wx',mode:0o600})
      }
      start()
    } else {
      if(enabled())fs.unlinkSync(marker)
      close()
      if(ready())collect(true)
    }
    return poll()
  }
  try {if(enabled())start()} catch { /* No readable opt-in. */ }
  return {getDots,setDots,close}
}
module.exports={createDots}
