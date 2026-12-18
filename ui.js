const $ = id => document.getElementById(id)
const wall = $('wall'), search = $('search'), modal = document.querySelector('dialog')
let cards = [], selected, pinned, overview = false, busy = false
let accessMessage = ''
let custom = JSON.parse(localStorage.getItem('dot') || 'null'), lastShape
// Native window IDs belong to this session. Forget them on close and reload.
const tasks = new Map(), task = $('task'), nameInput = $('taskName')
let draft = null, serial = 0
function visible() {
  const members = draft ? null : tasks.get(task.value)
  return cards.filter(c=>(!members || members.has(c.id)) && c.title.toLowerCase().includes(search.value.trim().toLowerCase()))
}
function updateTasks(){
  const live = new Set(cards.map(c=>c.id))
  for(const group of [...tasks.values(),draft]){
    if(group) for(const id of group) if(!live.has(id)) group.delete(id)
  }
  for(const option of [...task.options]){
    if(option.value && !tasks.get(option.value).size){
      if(option.selected) task.value=''
      tasks.delete(option.value)
      option.remove()
    }
  }
}
function switchTask(){
  draft=null
  overview=false
  pinned=null
  search.value=''
  render()
}
task.onchange=switchTask
$('forget').onclick=()=>{
  tasks.delete(task.value)
  task.remove(task.selectedIndex)
  task.value=''
  switchTask()
}
$('newTask').onclick=()=>{
  draft=new Set()
  overview=true
  pinned=null
  search.value=nameInput.value=''
  render()
  nameInput.focus()
}
$('discard').onclick=switchTask
nameInput.oninput=()=>{$('create').disabled=!draft?.size || !nameInput.value.trim()}
$('builder').onsubmit=e=>{
  e.preventDefault()
  if(!draft?.size || !nameInput.value.trim())return
  const key=String(++serial)
  tasks.set(key,draft)
  task.add(new Option(nameInput.value.trim(),key))
  task.value=key
  switchTask()
}
function render(){
  const list = visible()
  $('builder').hidden=!draft
  document.querySelector('nav').hidden=$('tasks').hidden=!!draft
  $('orb').disabled=$('draw').disabled=!!draft
  $('forget').hidden=!task.value
  if(draft) nameInput.oninput()
  if (!list.some(c=>c.id===selected)) selected = list[0]?.id
  if (!list.some(c=>c.id===pinned) || pinned===selected) pinned=null
  const i = list.findIndex(c=>c.id===selected)
  const shape = overview ? 'ring' : pinned ? 'split' : custom || 'sphere'
  if (shape!==lastShape) {
    window.morphDot?.(shape)
    lastShape=shape
  }
  const status = !list.length ? (cards.length?'No matching windows':'No windows available · Refresh to try again') :
    draft ? 'Choose windows for this session · '+draft.size+' selected' :
    overview ? list.length+' windows · Select one to bring it to the stage' :
    pinned ? 'Comparing · Use the arrows to change the right window' :
    (i+1)+'  /  '+list.length+'   ·   '+(custom?'Custom Dot':'Dot')+' opens the overview'
  const message = accessMessage || status
  if ($('status').textContent !== message) $('status').textContent = message
  $('orb').setAttribute('aria-pressed',String(overview))
  $('compare').setAttribute('aria-pressed',String(!!pinned))
  $('compare').textContent = pinned?'End comparison':'Compare'
  $('compare').disabled = list.length<2
  $('open').disabled = !selected
  $('prev').disabled = $('next').disabled = list.length<(pinned?3:2)
  wall.className=overview?'grid':pinned?'pair':''
  const unused = new Map([...wall.children].map(el=>[el.dataset.id,el]))
  list.forEach((card,j)=>{
    let d=j-i
    if(list.length>2 && Math.abs(d)>list.length/2) d-=Math.sign(d)*list.length
    if(!overview && (pinned ? card.id!==pinned && card.id!==selected : Math.abs(d)>1)) return
    let el=unused.get(card.id)
    if(!el){
      el=document.createElement('button')
      el.dataset.id=card.id
      el.onclick=()=>{
        if(draft){
          if(!draft.delete(card.id)) draft.add(card.id)
          render()
        }
        else if(overview){overview=false;selected=card.id;render()}
        else if(pinned || selected===card.id) openWindow(card.id)
        else {selected=card.id;render()}
      }
      wall.append(el)
    }
    unused.delete(card.id)
    if(draft) el.setAttribute('aria-pressed',String(draft.has(card.id)))
    else el.removeAttribute('aria-pressed')
    el.className='card'+(selected===card.id?' active':'')
    el.style.setProperty('--d',pinned?Number(selected===card.id):d)
    el.title=card.title
    el.setAttribute('aria-label',card.title)
    el.setAttribute('aria-current',String(card.id===selected))
    const preview=document.createElement(card.image?'img':'span')
    preview.className='preview'
    if(card.image){preview.src=card.image;preview.alt=''}
    else preview.textContent='Preview unavailable'
    const label=document.createElement('span')
    label.className='caption'
    if(card.icon){const icon=new Image();icon.src=card.icon;icon.alt='';label.append(icon)}
    label.append(card.title)
    el.replaceChildren(preview,label)
  })
  unused.forEach(el=>el.remove())
  if(overview && list.some((c,i)=>wall.children[i]?.dataset.id!==c.id)) [...wall.children].sort((a,b)=>list.findIndex(c=>c.id===a.dataset.id)-list.findIndex(c=>c.id===b.dataset.id)).forEach(el=>wall.append(el))
}
async function refresh(){
  if(busy)return
  busy=true
  try {
    const data=await desktop.windows()
    accessMessage=data.error || ''
    const incoming=data.cards || []
    cards=cards.filter(c=>incoming.some(x=>x.id===c.id)).map(c=>incoming.find(x=>x.id===c.id))
    cards.push(...incoming.filter(c=>!cards.some(x=>x.id===c.id)))
    if (!accessMessage) updateTasks()
    $('hotkey').textContent=data.shortcut?data.shortcut.replace('Control','Ctrl').split('+').join(' + '):'Shortcut unavailable'
    render()
  }catch(e){$('status').textContent='Could not refresh windows. Try again.';console.error(e)}
  finally{busy=false}
}
async function openWindow(id){
  if(!id)return
  try {
    if(await desktop.focus(id)) return
  } catch(e){ console.error(e) }
  $('status').textContent=accessMessage || 'Could not switch to this window. Refresh and try again.'
}
function move(step){
  const list=visible().filter(c=>c.id!==pinned)
  const index=list.findIndex(c=>c.id===selected)
  selected=list[(index+step+list.length)%list.length]?.id
  overview=false
  render()
}
$('next').onclick=()=>move(1)
$('prev').onclick=()=>move(-1)
$('open').onclick=()=>openWindow(selected)
$('refresh').onclick=refresh
$('compare').onclick=()=>{
  overview=false
  if(pinned){pinned=null;render()}
  else {const left=selected;move(1);pinned=left;render()}
}
$('orb').onclick=()=>{pinned=null;overview=!overview;render()}
search.oninput=()=>{pinned=null;render()}
document.onkeydown=e=>{
  if(modal.open)return
  if(e.key==='Escape'){
    if(search.value){search.value='';render()}
    else if(draft) switchTask()
    else if(overview || pinned){overview=false;pinned=null;render()}
    else desktop.dismiss()
    return
  }
  if(draft || e.target===task)return
  if(e.target===search && e.key!=='Enter')return
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();move(e.key==='ArrowRight'?1:-1);wall.querySelector('.active')?.focus()}
  if(e.key==='Enter' && e.target.tagName!=='BUTTON')openWindow(selected)
  if(e.key==='/'){e.preventDefault();search.focus()}
}
const pad=$('pad'), pen=pad.getContext('2d')
let points=[]
$('draw').onclick=()=>{points=[];pen.clearRect(0,0,280,280);$('apply').disabled=true;modal.showModal()}
pad.onpointerdown=e=>{
  pad.setPointerCapture(e.pointerId)
  points=[]
  pen.clearRect(0,0,280,280)
  pen.beginPath()
  pen.strokeStyle='#ffbd98'
  pen.lineWidth=3
  $('apply').disabled=true
  pad.onpointermove(e)
}
pad.onpointermove=e=>{
  if(!pad.hasPointerCapture(e.pointerId))return
  const x=Math.max(0,Math.min(280,e.offsetX)),y=Math.max(0,Math.min(280,e.offsetY))
  points.push([x/280,y/280])
  pen.lineTo(x,y);pen.stroke()
}
pad.onpointerup=()=>{
  pen.closePath();pen.stroke()
  pen.fillStyle='#ffbd9844';pen.fill('evenodd')
  const length=points.slice(1).reduce((sum,[x,y],i)=>sum+Math.hypot(x-points[i][0],y-points[i][1]),0)
  $('apply').disabled=length<.08
}
function save(value){
  localStorage.setItem('dot',JSON.stringify(value))
  custom=value;overview=false;pinned=null;modal.close();render()
}
$('reset').onclick=()=>save(null)
$('apply').onclick=()=>save(points)
$('cancel').onclick=()=>modal.close()
desktop.onRefresh(refresh)
window.addEventListener('focus',refresh)
document.addEventListener('visibilitychange',()=>{if(!document.hidden) refresh()})
setInterval(()=>{if(!document.hidden && !modal.open) refresh()},5000)
refresh()
