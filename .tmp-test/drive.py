import subprocess,sys,time,re,os
import xml.etree.ElementTree as ET
pkg,apk1,apk2=sys.argv[1:4]
start=sys.argv[4]; actions=sys.argv[5:]
os.makedirs('shots',exist_ok=True)
def adb(*a,**k): return subprocess.run(['adb',*a],capture_output=True,text=True,timeout=120,**k)
def shot(n):
    with open(f'shots/{n}.png','wb') as f: subprocess.run(['adb','exec-out','screencap','-p'],stdout=f,timeout=60)
def nodes():
    for _ in range(4):
        adb('shell','uiautomator','dump','/sdcard/u.xml'); r=adb('shell','cat','/sdcard/u.xml').stdout
        try: return list(ET.fromstring(r[r.index('<?xml'):]).iter('node'))
        except Exception: time.sleep(3)
    return []
def tap(label,last=False):
    ns=[n for n in nodes() if label in (n.get('text') or '') or label in (n.get('content-desc') or '')]
    if not ns: print('NOT FOUND',label,[ (n.get('text') or n.get('content-desc')) for n in nodes()][:60]); return False
    x1,y1,x2,y2=map(int,re.findall(r'\d+',ns[-1 if last else 0].get('bounds')))
    print('tap',label,(x1,y1,x2,y2)); adb('shell','input','tap',str((x1+x2)//2),str((y1+y2)//2)); return True
print(adb('install',apk1)); print(adb('shell','dumpsys','package','com.google.android.webview').stdout.count('versionName'), re.findall('versionName=.*',adb('shell','dumpsys','package','com.google.android.webview').stdout))
adb('shell','settings','put','secure','immersive_mode_confirmations','confirmed')
adb('shell','settings','put','global','hide_error_dialogs','1')
launch=lambda: adb('shell','am','start','-W','-a','android.intent.action.MAIN','-c','android.intent.category.LAUNCHER','-n',f'{pkg}/.MainActivity')
print(launch().stdout); time.sleep(15); shot('1-setup')
for _ in range(3):
    if not tap('Wait'): break
    time.sleep(6)
shot('1b')
f=[n for n in nodes() if n.get('text')=='플레이어 1']
if f:
    x1,y1,x2,y2=map(int,re.findall(r'\d+',f[-1].get('bounds'))); print('tap color',x1-80,(y1+y2)//2); adb('shell','input','tap',str(x1-80),str((y1+y2)//2))
time.sleep(5); shot('2-color')
ns=nodes(); print('COLOR', [n.get('text') for n in ns if n.get('text')][:12], {n.get('package') for n in ns})
if not any('명' in (n.get('text') or '') for n in ns): adb('shell','input','keyevent','4'); time.sleep(3)
tap('플레이어 1',True); time.sleep(3); adb('shell','input','text','ABC'); time.sleep(3); shot('3-keyboard'); adb('shell','input','keyevent','111'); time.sleep(3)
for _ in range(5):
    if tap(start): break
    adb('shell','input','swipe','500','1600','500','600'); time.sleep(3)
time.sleep(12); shot('4-game')
for i,a in enumerate(actions): tap(a); time.sleep(12); shot(f'5-action{i}')
adb('shell','settings','put','system','accelerometer_rotation','0'); adb('shell','settings','put','system','user_rotation','1'); time.sleep(12); shot('6-landscape')
adb('shell','settings','put','system','user_rotation','0'); time.sleep(5)
adb('shell','input','keyevent','4'); time.sleep(3); print('BACK', 'Google search' in str([n.get('content-desc') for n in nodes()])); print('REOPEN',launch().stdout); time.sleep(4); shot('6b-back-again')
print('update',adb('install','-r',apk2)); print(re.findall('version(?:Name|Code)=.*',adb('shell','dumpsys','package',pkg).stdout))
print(launch().stdout); time.sleep(15); shot('7-after-update'); print([n.get('text') for n in nodes() if n.get('text')][:40])
adb('shell','input','keyevent','3'); time.sleep(5); print(launch().stdout); time.sleep(5); shot('8-home-return')
log=adb('logcat','-d').stdout; open('shots/logcat.txt','w').write(log)
print('\n'.join(l for l in log.splitlines() if re.search(r'chromium.*CONSOLE|FATAL|WebGL',l))[:4000])

import base64,io
from PIL import Image
for f in sorted(os.listdir('shots')):
    if not f.endswith('.png'): continue
    im=Image.open('shots/'+f).convert('RGB'); im.thumbnail((900,900)); b=io.BytesIO(); im.save(b,'JPEG',quality=70); t=base64.b64encode(b.getvalue()).decode()
    for i in range(0,len(t),3000): print('IMG',f[:-4],t[i:i+3000])
