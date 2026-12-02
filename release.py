#!/usr/bin/env python3
"""Le pone número de versión a cada import para que el navegador no sirva
una copia vieja cuando se publica un cambio. Uso: python3 release.py [version]"""
import re, sys, glob, datetime, pathlib

V = sys.argv[1] if len(sys.argv) > 1 else datetime.datetime.now().strftime('%Y%m%d%H%M')
raiz = pathlib.Path(__file__).parent

imp = re.compile(r"(['\"])((?:\./|\.\./)[^'\"?]+\.js)(?:\?v=[\w.]+)?\1")
src = re.compile(r'(src=")(js/app\.js)(?:\?v=[\w.]+)?(")')
meta = re.compile(r'<meta name="app-version" content="[^"]*">')

for f in [raiz / 'index.html', *raiz.glob('js/*.js'), *raiz.glob('js/paginas/*.js')]:
    t = f.read_text(encoding='utf-8')
    n = imp.sub(lambda m: f'{m.group(1)}{m.group(2)}?v={V}{m.group(1)}', t)
    n = src.sub(lambda m: f'{m.group(1)}{m.group(2)}?v={V}{m.group(3)}', n)
    if f.name == 'index.html':
        if meta.search(n):
            n = meta.sub(f'<meta name="app-version" content="{V}">', n)
        else:
            n = n.replace('<title>', f'<meta name="app-version" content="{V}">\n<title>', 1)
    if n != t:
        f.write_text(n, encoding='utf-8')

print('versión', V)
