#!/usr/bin/env python3
"""Copiaza interfata DashDeck (windows/src) in proiectul Android (android/app/src/main/assets/ui)
si pregateste bibliotecile comune. Se ruleaza dupa fiecare schimbare a interfetei:
    python3 windows/android/make-assets.py"""
import os, re, shutil, sys

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DST = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(SRC), 'android', 'app', 'src', 'main', 'assets', 'ui')

shutil.rmtree(DST, ignore_errors=True)
for d in ('renderer', 'lib', 'android', 'browser'):
    os.makedirs(os.path.join(DST, d))

for f in ('index.html', 'style.css', 'app.js'):
    shutil.copy(os.path.join(SRC, 'src/renderer', f), os.path.join(DST, 'renderer', f))
for f in ('padkind.js', 'i18n.js'):
    shutil.copy(os.path.join(SRC, 'src/lib', f), os.path.join(DST, 'lib', f))

# bibliotecile node (module CommonJS) pachetate pentru browser
mods = ['library', 'categorize', 'palette', 'settings']
out = ["(function(){'use strict';",
       "const mods={};",
       "const stub={join:(...a)=>a.join('/'),basename:p=>String(p).split(/[\\\\/]/).pop(),dirname:p=>String(p).replace(/[\\\\/][^\\\\/]*$/,'')};",
       "function req(n){const k=n.replace(/^.*\\//,'').replace(/\\.js$/,'');if(k==='fs'||k==='path')return stub;if(!mods[k])throw new Error('lipseste '+k);return mods[k];}"]
for m in mods:
    code = open(os.path.join(SRC, 'src/lib', m + '.js'), encoding='utf-8').read()
    out.append("{const module={exports:{}};const exports=module.exports;(function(module,exports,require){\n%s\n})(module,exports,req);mods['%s']=module.exports;}" % (code, m))
out.append("window.__xlib=mods;})();")
open(os.path.join(DST, 'android', 'android-libs.js'), 'w', encoding='utf-8').write('\n'.join(out))
shutil.copy(os.path.join(SRC, 'android/android-shim.js'), os.path.join(DST, 'android', 'android-shim.js'))

# browserul integrat (bara + pagina de start)
for f in os.listdir(os.path.join(SRC, 'android/browser')):
    shutil.copy(os.path.join(SRC, 'android/browser', f), os.path.join(DST, 'browser', f))

# index.html: adaugam puntea inainte de restul scripturilor
p = os.path.join(DST, 'renderer', 'index.html')
h = open(p, encoding='utf-8').read()
tag = '<script src="../lib/padkind.js"></script>'
assert tag in h
h = h.replace(tag, '<script src="../android/android-libs.js"></script>\n  <script src="../android/android-shim.js"></script>\n  ' + tag)
open(p, 'w', encoding='utf-8').write(h)
print('ok ->', DST)
