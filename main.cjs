const { app, BrowserWindow, globalShortcut, ipcMain } = require('electron')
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
  if (mac && process.argv.includes('--gallery-smoke')) {
    const result = await adapter.windows()
    const ok = await win.webContents.executeJavaScript(`(async()=>{
      const data=await window.desktop.windows()
      document.querySelector('#orb').click()
      await new Promise(resolve=>setTimeout(resolve,600))
      return Array.isArray(data.cards) && document.querySelector('#wall').classList.contains('grid') &&
        document.querySelector('#dot').toDataURL().length>3000
    })()`)
    console.log('Mac smoke', {ok, shortcut, windows:result.cards.length, permissionNotice:!!result.error})
    app.exit(ok && shortcut ? 0 : 1)
  }
}).catch(e=>{console.error(e);app.exit(1)})
app.on('window-all-closed',()=>app.quit())
app.on('will-quit',()=>globalShortcut.unregisterAll())
