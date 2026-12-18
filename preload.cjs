const {contextBridge,ipcRenderer} = require('electron')
contextBridge.exposeInMainWorld('desktop',{
  mac:process.platform==='darwin',
  launchSkydive:()=>ipcRenderer.invoke('skydive:open'),
  copyPrompt:()=>ipcRenderer.invoke('dots:prompt'),
  showSkill:()=>ipcRenderer.send('dots:skill'),
  getDots:()=>ipcRenderer.invoke('dots:get'),
  setDots:enabled=>ipcRenderer.invoke('dots:set',enabled),
  onDots:fn=>ipcRenderer.on('dots:update',(_,state)=>fn(state)),
  windows:()=>ipcRenderer.invoke('windows'),
  focus:id=>ipcRenderer.invoke('focus',id),
  dismiss:()=>ipcRenderer.send('dismiss'),
  onRefresh:fn=>ipcRenderer.on('refresh',()=>fn())
})
