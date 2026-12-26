# 🌱 와파 화면 안내 글자 목록 만들기 → up/tr_keys.json  (화면 글이 바뀌면 다시 돌리세요)
# 사용: python3 up/build_tr_keys.py <파일들…>  (목록은 up/tr_files.txt)
import re,json,html,sys
files=sys.argv[1:]
lit=re.compile(r"'((?:[^'\\\n]|\\.)*)'|\"((?:[^\"\\\n]|\\.)*)\"|`((?:[^`\\]|\\.)*)`")
def unesc(s):
    try: return bytes(s,'utf-8').decode('unicode_escape').encode('latin-1').decode('utf-8')
    except Exception: return s.replace("\\'","'").replace('\\"','"').replace('\\n','\n')
BAD=re.compile(r"(\.html|\.js|\.css|\.png|https?:|www\.|=>|\(\)|;\s*$|^[a-z0-9_.-]+$|^[A-Z0-9_]+$|^[#.]?[a-z][\w-]*(\s+[#.]?[a-z][\w-]*)*$|px\b|rgba?\(|var\(--|\$\{|^\s*[\[{]|data-|aria-|class=|function|return |\bnull\b|\bundefined\b|[{};]\s*[a-z-]+:|::|\\\\)")
out=set()
def add(t):
    t=html.unescape(t)
    for seg in re.split(r'<[^>]*>|\n',t):
        seg=re.sub(r'\s+',' ',seg).strip(' ·|')
        if len(seg)<2 or len(seg)>260: continue
        if not re.search('[A-Za-z]{2}',seg): continue
        if re.search('[가-힣]',seg): continue
        if ' ' not in seg and not re.match(r'^[A-Z][a-z]+[.!?]?$',seg) and not re.match(r'^[A-Z][a-zA-Z]*$',seg): continue
        if BAD.search(seg): continue
        out.add(seg)
        core=re.sub(r'^[^A-Za-z0-9(“"‘\']+','',seg).strip()   # 앞의 그림 글자(☎ 📞 ✓ …) 뺀 것도
        if core!=seg and len(core)>=2 and re.search('[A-Za-z]{2}',core): out.add(core)
for f in files:
    s=open(f,encoding='utf8').read()
    s=re.sub(r'/\*.*?\*/','',s,flags=re.S)
    for m in lit.finditer(s):
        v=m.group(1) or m.group(2) or m.group(3) or ''
        add(unesc(v))
    if f.endswith('.html'):
        body=re.sub(r'<script.*?</script>|<style.*?</style>|<!--.*?-->','',s,flags=re.S)
        for t in re.findall(r'>([^<>]+)<',body): add(t)
        for t in re.findall(r'(?:placeholder|aria-label|title|alt)="([^"]+)"',body): add(t)
print(len(out))
json.dump(sorted(out),open('up/tr_keys.json','w'),ensure_ascii=False,separators=(',',':'))

# 🌱 2026-12-27 문서(사용설명서 영어판): 문단 · 목록 · 제목을 통째로(안의 <b> 같은 꾸밈 그대로) — 문장이 끊기지 않게
import re as _re
DOCS=['wafa_guide_en.html']
blocks=set()
for f in DOCS:
    s=open(f,encoding='utf8').read()
    body=_re.sub(r'<script.*?</script>|<style.*?</style>|<!--.*?-->','',s,flags=_re.S)
    for m in _re.finditer(r'<(p|li|h1|h2|h3|td|th|summary|figcaption)\b[^>]*>(.*?)</\1>',body,flags=_re.S):
        inner=_re.sub(r'\s+',' ',m.group(2)).strip()
        if _re.search('[A-Za-z]{2}',_re.sub('<[^>]+>','',inner)) and not _re.search('[가-힣]',inner) and 2<=len(inner)<=1400 and not _re.search(r'<(p|li|div|ul|ol|table|h[1-6])\b',inner):
            blocks.add(inner)
allk=sorted(set(json.load(open('up/tr_keys.json')))|blocks)
json.dump(allk,open('up/tr_keys.json','w'),ensure_ascii=False,separators=(',',':'))
print('docs blocks',len(blocks),'total',len(allk))
