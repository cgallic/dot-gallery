const {desktopCapturer} = require('electron')
const user = require('koffi').load('user32.dll')
const foreground = user.func('uintptr_t GetForegroundWindow()')
const pid = user.func('uint32_t GetWindowThreadProcessId(uintptr_t, _Out_ uint32_t *)')
const minimized = user.func('bool IsIconic(uintptr_t)')
const restore = user.func('bool ShowWindowAsync(uintptr_t,int)')
const activate = user.func('bool SetForegroundWindow(uintptr_t)')
function owner(hwnd) {
  const out = [0]
  return pid(hwnd, out) ? out[0] : 0
}
let known = new Map()
async function windows() {
  const sources = await desktopCapturer.getSources({types:['window'], thumbnailSize:{width:960,height:600}, fetchWindowIcons:true})
  const next = new Map(), cards = []
  for (const s of sources) {
    const handle = Number(s.id.split(':')[1])
    const processId = owner(handle)
    if (!processId || processId === process.pid || !s.name) continue
    const id = handle + '-' + processId
    next.set(id, {handle, processId})
    cards.push({id,title:s.name, icon:s.appIcon?.resize({width:32}).toDataURL(), image:s.thumbnail.isEmpty()?null:s.thumbnail.toDataURL()})
  }
  known = next
  return {cards}
}
async function focusWindow(id) {
  const item = known.get(id)
  if (!item || owner(item.handle) !== item.processId) return false
  if (minimized(item.handle)) {
    restore(item.handle,9)
    await new Promise(resolve=>setTimeout(resolve,120))
  }
  if (owner(item.handle) !== item.processId) return false
  activate(item.handle)
  await new Promise(resolve=>setTimeout(resolve,100))
  if (Number(foreground()) !== item.handle) return false
  return true
}
module.exports = {windows, focusWindow}
