# -*- coding: utf-8 -*-
"""단톡방 화면을 와파 사이트로 복사 (2026-12-22) — 폰플러스원 sync_garim.py 를 본뜸

    python3 tools/sync_room.py

  dantok(단톡방) → wafa/gr/room/  (예전 것은 지우고 새로)
  모든 .html 의 <head> 맨 앞에 wafa_garim_in.js 를 넣습니다(로그인 다리 · 결제 → 와파 · 와파 홈 손잡이).
  단톡방 원본을 고친 뒤에는 이걸 다시 돌리고 wafa 를 올리면 됩니다.
"""
import os, re, shutil

HOME = os.environ.get('WEAVE_HOME', '/home/claude')
SRC = os.path.join(HOME, 'dantok')
DST = os.path.join(HOME, 'wafa', 'gr', 'room')
SKIP_DIR = {'.git', '.github', 'sql', 'functions', 'node_modules', 'tools'}
SKIP_FILE = re.compile(r'^(CNAME|README.*|.*\.md|sw\.js|.*admin.*|.*\.sql|.*\.py|.*\.sh|404\.html)$', re.I)
VER = '20261222a'

def inject(html, depth):
    tag = '<script src="%swafa_garim_in.js?v=20261224a%s"></script>' % ('../' * depth, VER)
    if 'wafa_garim_in.js' in html: return html
    m = re.search(r'<head[^>]*>', html, re.I)
    return html[:m.end()] + '\n' + tag + html[m.end():] if m else tag + '\n' + html

if os.path.isdir(DST): shutil.rmtree(DST)
n = 0
for root, dirs, files in os.walk(SRC):
    dirs[:] = [d for d in dirs if d not in SKIP_DIR and not d.startswith('.')]
    rel = os.path.relpath(root, SRC)
    out = os.path.normpath(os.path.join(DST, rel)); os.makedirs(out, exist_ok=True)
    depth = 2 + (0 if rel == '.' else rel.count(os.sep) + 1)
    for f in files:
        if SKIP_FILE.match(f) or f.startswith('.'): continue
        s, d = os.path.join(root, f), os.path.join(out, f)
        if f.lower().endswith('.html'):
            h = open(s, encoding='utf-8', errors='surrogateescape').read()
            open(d, 'w', encoding='utf-8', errors='surrogateescape').write(inject(h, depth))
        else:
            shutil.copy2(s, d)
        n += 1
print('room ← dantok %d files' % n)
