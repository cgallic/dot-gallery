const {desktopCapturer, systemPreferences} = require('electron')
const koffi = require('koffi')
const framework = name => koffi.load('/System/Library/Frameworks/'+name+'.framework/'+name)
const cf = framework('CoreFoundation')
const cg = framework('CoreGraphics')
const ax = framework('ApplicationServices')
const count = cf.func('long CFArrayGetCount(void *)')
const get = cf.func('void *CFArrayGetValueAtIndex(void *, long)')
const value = cf.func('void *CFDictionaryGetValue(void *, void *)')
const number = cf.func('bool CFNumberGetValue(void *, long, _Out_ int32_t *)')
const release = cf.func('void CFRelease(void *)')
const equal = cf.func('bool CFEqual(void *, void *)')
const string = cf.func('void *CFStringCreateWithCString(void *, const char *, uint32_t)')
const constant = (lib,name) => koffi.decode(lib.symbol(name,'void *'),'void *')
const yes = constant(cf,'kCFBooleanTrue')
const windowInfo = cg.func('void *CGWindowListCopyWindowInfo(uint32_t, uint32_t)')
const windowKey = constant(cg,'kCGWindowNumber')
const ownerKey = constant(cg,'kCGWindowOwnerPID')
const application = ax.func('void *AXUIElementCreateApplication(int32_t)')
const read = ax.func('int AXUIElementCopyAttributeValue(void *, void *, _Out_ void **)')
const write = ax.func('int AXUIElementSetAttributeValue(void *, void *, void *)')
const perform = ax.func('int AXUIElementPerformAction(void *, void *)')
const timeout = ax.func('int AXUIElementSetMessagingTimeout(void *, float)')
// Private macOS bridge. Never guess which window to raise based on its title.
let getWindow
try { getWindow = ax.func('int _AXUIElementGetWindow(void *, _Out_ uint32_t *)') } catch {}
const attr = {}
for (const key of ['Windows','Main','Raise','Frontmost','FocusedWindow','Minimized']) {
  attr[key] = string(null,'AX'+key,0x08000100)
}
const no = constant(cf,'kCFBooleanFalse')
function integer(dict,key) {
  const ptr=value(dict,key), out=[0]
  return ptr && number(ptr,3,out) ? out[0] : 0
}
function owners() {
  const list=windowInfo(0,0), result=new Map()
  if (!list) return result
  try {
    for(let i=0,n=count(list);i<n;i++){
      const row=get(list,i)
      result.set(integer(row,windowKey)>>>0,integer(row,ownerKey))
    }
    return result
  } finally {release(list)}
}
let known=new Map(), requestedScreenAccess=false
const screenError='Allow Screen Recording for Dot Gallery in System Settings → Privacy & Security, then quit and reopen Dot Gallery.'
async function windows(){
  if(process.argv.includes('--gallery-smoke')){
    if(!getWindow || ![...owners().values()].includes(process.pid)) throw Error('Native window lookup failed')
    return {cards:[],error:screenError}
  }
  let permission=systemPreferences.getMediaAccessStatus('screen')
  if(permission==='denied' && !requestedScreenAccess){
    requestedScreenAccess=true
    cg.func('bool CGRequestScreenCaptureAccess()')()
    permission=systemPreferences.getMediaAccessStatus('screen')
  }
  if(permission==='denied'||permission==='restricted'){
    known.clear()
    return {cards:[],error:screenError}
  }
  let sources
  try {
    sources=await desktopCapturer.getSources({types:['window'],thumbnailSize:{width:960,height:600},fetchWindowIcons:true})
  } catch {
    known.clear()
    return {cards:[],error:permission==='granted'?'Window capture failed. Refresh to try again.':screenError}
  }
  if(systemPreferences.getMediaAccessStatus('screen')!=='granted'){
    known.clear()
    return {cards:[],error:screenError}
  }
  const next=new Map(), cards=[], processes=owners()
  for (const s of sources) {
    const handle=Number(s.id.split(':')[1]), pid=processes.get(handle)
    if (!handle || !pid || pid===process.pid || !s.name) continue
    const id=handle+'-'+pid
    next.set(id,{handle,pid})
    cards.push({id,title:s.name,icon:s.appIcon?.resize({width:32}).toDataURL(),image:s.thumbnail.isEmpty()?null:s.thumbnail.toDataURL()})
  }
  known=next
  const error=!getWindow?'This macOS version does not support precise window switching.':
    !systemPreferences.isTrustedAccessibilityClient(false)?'Allow Accessibility for Dot Gallery in System Settings → Privacy & Security to switch windows.':undefined
  return {cards,error}
}
function attribute(element,key){
  const out=[null]
  return read(element,attr[key],out)===0?out[0]:null
}
function matches(element,handle){
  const out=[0]
  return !!element && getWindow(element,out)===0 && out[0]===handle
}
async function focusWindow(id){
  const item=known.get(id)
  if(!item || !getWindow || owners().get(item.handle)!==item.pid || !systemPreferences.isTrustedAccessibilityClient(true)) return false
  const app=application(item.pid)
  if(!app)return false
  let list
  try {
    timeout(app,0.5)
    list=attribute(app,'Windows')
    if(!list)return false
    for(let i=0,n=count(list);i<n;i++){
      const target=get(list,i)
      if(!matches(target,item.handle))continue
      timeout(target,0.5)
      write(target,attr.Minimized,no)
      write(app,attr.Frontmost,yes)
      write(target,attr.Main,yes)
      perform(target,attr.Raise)
      for(let attempt=0;attempt<8;attempt++){
        await new Promise(resolve=>setTimeout(resolve,70))
        const front=attribute(app,'Frontmost'), focused=attribute(app,'FocusedWindow')
        try {
          if(front && equal(front,yes) && matches(focused,item.handle))return true
        } finally {
          if(front)release(front)
          if(focused)release(focused)
        }
      }
      return false
    }
    return false
  } finally {
    if(list)release(list)
    release(app)
  }
}
module.exports={windows,focusWindow}
