const {contextBridge,ipcRenderer} = require('electron')
contextBridge.exposeInMainWorld('desktop',{
  windows:()=>ipcRenderer.invoke('windows'),
  focus:id=>ipcRenderer.invoke('focus',id),
  dismiss:()=>ipcRenderer.send('dismiss'),
  onRefresh:fn=>ipcRenderer.on('refresh',()=>fn())
})
