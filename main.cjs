const { app, BrowserWindow, globalShortcut, ipcMain } = require('electron')
const {execFile} = require('node:child_process')
const path = require('node:path')
const {shell} = require('electron')
const {createDots} = require('./dots.cjs')
const skill = path.join(__dirname, 'skill', 'dot-gallery')
const smoke = process.argv.includes('--gallery-smoke')
const mac = process.platform === 'darwin'
let win, shortcut
function dismiss(){
  if (shortcut || mac) win.hide()
  else win.minimize()
}
function reveal() {
  win.show()
  win.focus()
  win.webContents.send('refresh')
}
if (!app.requestSingleInstanceLock()) app.quit()
else app.whenReady().then(async()=>{
  win = new BrowserWindow({width:1410,height:900,minWidth:820,minHeight:620,backgroundColor:'#101115',autoHideMenuBar:true,show:false,webPreferences:{sandbox:true,preload:require('path').join(__dirname,'preload.cjs')}})
  win.webContents.on('will-navigate', e=>e.preventDefault())
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  const adapter = require(mac ? './mac.cjs' : './windows.cjs')
  const testHome = smoke ? require('node:fs').mkdtempSync(path.join(app.getPath('temp'),'gallery-test-')) : undefined
  const dots = createDots(state=>{
    if (!win.isDestroyed()) win.webContents.send('dots:update',state)
  }, testHome)
  app.once('before-quit',()=>dots.close())
  ipcMain.handle('dots:get',()=>dots.getDots())
  ipcMain.handle('dots:set',(_,enabled)=>{
    if(typeof enabled!=='boolean') throw new TypeError('Expected true or false')
    return dots.setDots(enabled)
  })
  ipcMain.handle('dots:prompt',()=>{
    if(!dots.getDots().enabled)return false
    require('electron').clipboard.writeText(
      'For this task, use the connected computer with Dot Gallery. Read the local skill at ' +
      path.join(skill,'SKILL.md') +
      ' and use its report.py to share a generic task title and status as you work. Keep private details out of the gallery. If you cannot access that computer, tell me. My task is '
    )
    return true
  })
  ipcMain.on('dots:skill',()=>shell.showItemInFolder(path.join(skill,'SKILL.md')))
  ipcMain.handle('skydive:open',async()=>{
    if (!mac) return false
    // Only ask Launch Services to open the installed app. Never synthesize
    // a shortcut, which may be bound to another action on this Mac.
    const open = name=>new Promise(resolve=>{
      execFile('/usr/bin/open',['-a',name],{timeout:5000},err=>resolve(!err))
    })
    if (await open('Skydive')) return true
    await open('ChatGPT')
    return false
  })
  ipcMain.handle('windows', async()=>({...await adapter.windows(), shortcut}))
  ipcMain.handle('focus', async(_,id)=>{
    if (!await adapter.focusWindow(id)) return false
    dismiss()
    return true
  })
  ipcMain.on('dismiss', dismiss)
  const keys = mac ? ['Control+Option+Command+G','Control+Option+Shift+G'] : ['Control+Alt+G','Control+Alt+Shift+G']
  shortcut = keys.find(key=>globalShortcut.register(key,reveal))
  app.on('second-instance',reveal)
  app.on('activate',reveal)
  await win.loadFile('index.html')
  reveal()
  if (mac && smoke) {
    const result = await adapter.windows()
    const ok = await win.webContents.executeJavaScript(`(async()=>{
      const data=await window.desktop.windows()
      document.querySelector('#orb').click()
      await new Promise(resolve=>setTimeout(resolve,600))
      return Array.isArray(data.cards) && document.querySelector('#wall').classList.contains('grid') &&
        document.querySelector('#dot').toDataURL().length>3000
    })()`)
    if (ok) await require('./smoke.cjs')(win,skill,testHome)
    console.log('Mac smoke', {ok, shortcut, windows:result.cards.length, permissionNotice:!!result.error})
    app.exit(ok && shortcut ? 0 : 1)
  }
}).catch(e=>{console.error(e);app.exit(1)})
app.on('window-all-closed',()=>app.quit())
app.on('will-quit',()=>globalShortcut.unregisterAll())
