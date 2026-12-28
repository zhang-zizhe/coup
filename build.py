"""Rebuild the static Pages files and all three downloads. No external packages."""
import base64
import sys
import subprocess
import tempfile
import shutil
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from iphone.bundle import bundle
root=Path(__file__).resolve().parent
web=root/'web'
public=root/'public'
out=root/'downloads'
out.mkdir(exist_ok=True)

def read(p):
    return p.read_text(encoding='utf-8')

def write(p,s):
    p.write_text(s,encoding='utf-8')

def data(path,mime):
    return 'data:'+mime+';base64,'+base64.b64encode(path.read_bytes()).decode()

def script(src):
    return '<script>'+src.replace('</script','<\\/script')+'</script>'

engine=bundle(web/'engine.template.js')
write(web/'engine.js',engine)
source=read(public/'index.html')
before=source.split('<link rel="stylesheet"')[0]
before+='<meta name="apple-mobile-web-app-capable" content="yes">\n'
before+='<meta name="description" content="政变 COUP · 2–10 人手机诈唬桌游。四位房间号、扫码入座，支持审判官、阵营模式、双人选牌与离线试玩。">\n'
after='</head>'+source.split('</head>')[1]
tags='<link rel="stylesheet" href="public/style.css?v=1.1.1">\n<link rel="icon" href="public/crest.svg">\n'
for path in ['public/data.js','web/mqtt.min.js','web/crypto.js','web/engine.js','web/online.js','public/app.js','web/install.js']:
    tags+='<script defer src="'+path+'?v=1.1.1"></script>\n'
write(root/'index.html',before+tags+after)

css=read(public/'style.css')
for name,mime in [('title.woff','font/woff'),('deck.webp','image/webp'),('inquisitor.webp','image/webp'),('city.webp','image/webp')]:
    css=css.replace('url(art/'+name+')','url('+data(public/'art'/name,mime)+')')
body=before+'<meta name="offline" content="true"><style>'+css+'</style>'+after
js=''.join(script(s) for s in [read(public/'data.js'),engine,read(web/'online.js'),read(public/'app.js')])
licenses=read(root/'vendor/QRCode/LICENSE')+'\n'+read(root/'vendor/OFL.txt')
write(out/'coup.html',body.replace('</body>',js+'\n<!--'+licenses.replace('--','- -')+'-->\n</body>'))

with ZipFile(out/'coup-offline.zip','w',ZIP_DEFLATED) as archive:
    archive.write(out/'coup.html','coup.html')

with tempfile.TemporaryDirectory() as tmp:
    subprocess.run([sys.executable, str(root/'iphone/build.py'),tmp],check=True)
    shutil.copyfile(Path(tmp)/'coup.zip',out/'coup.zip')

with ZipFile(out/'coup-lan.zip','w',ZIP_DEFLATED) as archive:
    for f in ['game.js','rooms.js','server.js','start.bat','start.command','package.json','RULES.md','LAN.md']:
        archive.write(root/f,'coup/'+f)
    for folder in [public,root/'vendor']:
        for f in sorted(folder.rglob('*')):
            if f.is_file():
                archive.write(f,'coup/'+f.relative_to(root).as_posix())
