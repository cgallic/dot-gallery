import tempfile, subprocess, time, sys, ctypes, os
from playwright.sync_api import sync_playwright
if len(sys.argv)>1:
 import tkinter as t
 root=t.Tk()
 for i,(name,bg,fg) in enumerate([('Atlas','#15202e','#77dfcc'),('Solstice','#ffb891','#402e22'),('Orbit','#ada0fd','#211847')]):
  w=t.Toplevel(root) if i else root
  w.title('Gallery QA '+name)
  c=t.Canvas(w,width=780,height=420,bg=bg,highlightthickness=0)
  c.pack()
  for j in range(23):
   x=360+j*10
   c.create_oval(x,30+j*4,x+330-j*6,360-j*3,outline=fg,width=2)
  c.create_text(45,185,text=name,font=('Georgia',52),fill=fg,anchor='w')
  c.create_text(48,250,text='S T U D I O    /    0'+str(i+1),font=('Segoe UI',14),fill=fg,anchor='w')
 root.mainloop()
else:
 with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile, sync_playwright() as pw:
  fixture=subprocess.Popen([sys.executable,__file__,'fixture'])
  proc=subprocess.Popen([r'node_modules\electron\dist\electron.exe','.', '--user-data-dir='+profile,'--remote-debugging-port=19876'])
  try:
   for i in range(30):
    time.sleep(.5)
    if proc.poll()!=None:raise Exception(proc.returncode)
    try:
     b=pw.chromium.connect_over_cdp('http://127.0.0.1:19876')
     p=b.contexts[0].pages[0];break
    except Exception:pass
   p.on('pageerror',lambda e:print(e))
   def until(condition,timeout=10000):
    deadline=time.monotonic()+timeout/1000
    while not p.evaluate(condition):
     if time.monotonic()>deadline:raise AssertionError((condition,p.inner_text('#status'),ctypes.windll.user32.GetForegroundWindow()))
     time.sleep(.1)
   until("typeof desktop !== 'undefined'")
   shortcut=p.evaluate('async()=> (await desktop.windows()).shortcut')
   assert shortcut in ('Control+Alt+G','Control+Alt+Shift+G'), shortcut
   user=ctypes.windll.user32
   def reveal():
    keys=[{'Control':17,'Alt':18,'Shift':16,'G':71}[k] for k in shortcut.split('+')]
    assert proc.poll() is None and not any(user.GetAsyncKeyState(k)&32768 for k in (16,17,18,71,91,92))
    for key in keys:user.keybd_event(key,0,0,0)
    for key in reversed(keys):user.keybd_event(key,0,2,0)
    for _ in range(100):
     pid=ctypes.c_ulong()
     gallery=user.GetForegroundWindow()
     user.GetWindowThreadProcessId(gallery,ctypes.byref(pid))
     if pid.value==proc.pid and p.evaluate('!document.hidden'):return gallery
     time.sleep(.05)
    raise AssertionError((shortcut,gallery,pid.value,proc.pid))
   p.click('#refresh');p.fill('#search','Gallery QA',timeout=5000)
   until("document.querySelectorAll('.card').length===3",timeout=15000)
   print(p.inner_text('#status'),p.locator('.card').count(),p.inner_text('#hotkey'))
   assert p.locator('.card').count()==3
   p.click('#newTask')
   p.fill('#search','Gallery QA')
   members=['Gallery QA Atlas','Gallery QA Orbit']
   for title in members:p.get_by_title(title,exact=True).click()
   p.fill('#taskName','Studios')
   p.click('#create')
   assert sorted(p.locator('.card').evaluate_all("cards=>cards.map(c=>c.title)"))==members
   p.select_option('#task',value='')
   p.fill('#search','Gallery QA')
   assert p.locator('.card').count()==3
   print('Studios group and all windows passed')
   def shot(name):
    p.wait_for_timeout(800)
    assert all('Gallery QA' in x for x in p.locator('.caption').all_inner_texts())
    p.screenshot(path=name+'.png')
   shot('stage')
   p.click('#next');p.click('#compare');shot('compare')
   assert p.locator('.pair .card').count()==2
   p.click('#orb');shot('overview')
   p.locator('.card').first.click()
   p.click('#draw')
   r=p.locator('#pad').bounding_box()
   for j,(x,y) in enumerate([(140,10),(260,240),(140,190),(20,240),(140,10)]):
    p.mouse.move(r['x']+x,r['y']+y,steps=6)
    if not j:p.mouse.down()
   p.mouse.up();p.click('#apply',timeout=2000);shot('custom')
   gallery=reveal()
   hwnd,owner=map(int,p.locator('.active').get_attribute('data-id').split('-'))
   assert owner==fixture.pid
   print('pre',ctypes.windll.user32.GetForegroundWindow(),hwnd,p.evaluate('document.hasFocus()'))
   p.click('#open')
   for _ in range(100):
    if not user.IsWindowVisible(gallery) and user.GetForegroundWindow()==hwnd:break
    time.sleep(.05)
   assert not user.IsWindowVisible(gallery)
   print('Foreground match',p.inner_text('#status'),ctypes.windll.user32.GetForegroundWindow(),hwnd==ctypes.windll.user32.GetForegroundWindow())
   assert hwnd==ctypes.windll.user32.GetForegroundWindow()
   assert reveal()==gallery
   print('Registered shortcut returned to gallery',shortcut,gallery)
   fixture.terminate();fixture.wait();p.click('#refresh')
   until("document.querySelectorAll('.card').length===0",timeout=15000)
   assert p.locator('.card').count()==0
   print('Return and stale window removal passed')
  finally:
   fixture.terminate()
   if proc.poll()==None:proc.terminate()
   proc.wait()
