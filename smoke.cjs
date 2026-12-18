const {execFileSync} = require('node:child_process')
const path = require('node:path')
const assert = require('node:assert/strict')

// Runs only in a build test with an isolated task inbox.
module.exports = async function verifyModes(win,skill,home) {
  const evaluate = source=>win.webContents.executeJavaScript(source)
  const click = id=>evaluate("document.getElementById('"+id+"').click()")
  async function waitFor(condition){
    for(let i=0;i<60;i++){
      if(await evaluate(condition))return
      await new Promise(resolve=>setTimeout(resolve,100))
    }
    throw new Error('Timed out waiting for '+condition)
  }
  assert.equal(await evaluate('desktop.getDots().then(state=>state.enabled)'),false)
  await click('skydive')
  await waitFor("!document.querySelector('#targets').hidden && !document.querySelector('#launchSkydive').hidden")
  await click('dots')
  await waitFor("!document.querySelector('#toggleDots').disabled")
  await click('toggleDots')
  await waitFor("desktop.getDots().then(state=>state.enabled)")
  const send = status=>execFileSync('python3',[path.join(skill,'report.py'),'studio',status,'Compare documents'],{env:{...process.env,HOME:home}})
  send('working')
  await waitFor("document.querySelector('#dotTasks').textContent.includes('Working')")
  await click('skydive')
  send('completed')
  await waitFor("desktop.getDots().then(state=>state.tasks[0]?.status==='completed')")
  assert.equal(await evaluate("document.querySelector('#targets').hidden"),false)
  await click('dots')
  await waitFor("document.querySelector('#dotTasks').textContent.includes('Completed') && !document.querySelector('#toggleDots').disabled")
  await click('toggleDots')
  await waitFor("desktop.getDots().then(state=>!state.enabled && !state.tasks.length)")
  console.log('Independent Skydive controls and bundled local Dots reporter verified')
}
