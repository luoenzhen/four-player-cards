"""把 @letele/playing-cards 0.1.0（CC0，Adrian Kennard 按 1870 年前后的 Goodall & Son 牌描的）
渲染出来的 SVG 整理成游戏用的人头牌：去掉外框和角标，换成接近真油墨的颜色。
用法：python3 tools/build-cards.py <放 Sk.svg、Hq.svg… 的目录>"""
import re, sys, pathlib

src = pathlib.Path(sys.argv[1])
out = pathlib.Path(__file__).resolve().parent.parent / 'img'
INK = [('stroke="#44F"', 'stroke="#1c2654"'), ('fill="#44F"', 'fill="#2c55a6"'), ('stroke="red"', 'stroke="#c4202d"'),
       ('fill="red"', 'fill="#c4202d"'), ('fill="#FC4"', 'fill="#e8b23c"'), ('stroke="#000"', 'stroke="#15161b"')]
HEAD = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="659" height="1043" viewBox="-82.4 -130.4 164.8 260.8" fill="#15161b">'


def clean(s):
    for a, b in INK:
        s = s.replace(a, b)
    return re.sub(r'(id="|href="#)[SHDC]-[JQK]_svg__', r'\1', s).replace('</use>', '').replace('></path>', '/>')


def closed(s):
    return re.sub(r'<use ([^>]*[^/])>', r'<use \1/>', s)


for suit in 'SHCD':
    for rank in 'kqj':
        s = clean((src / f'{suit}{rank}.svg').read_text())
        defs = re.search(r'<defs>.*?</defs>', s, re.S)[0]
        body = s[s.index('</defs>') + 7:s.rindex('</svg>')]
        body = re.sub(r'<rect [^>]*></rect>', '', body)
        glyph = re.search(r'<use ([^>]*)href="#(\w)" height="32"', body)[2]
        defs = re.sub(rf'<symbol id="{glyph}".*?</symbol>', '', defs, flags=re.S)
        body = re.sub(r'<use [^>]*height="32"[^>]*>', '', body)
        body = re.sub(r'<use [^>]*height="26\.769"[^>]*>', '', body)
        (out / f'{suit.lower()}{rank.upper()}.svg').write_text(closed(HEAD + defs + body + '</svg>'))

# 怪：借梅花 J 的上半身，去掉衣服上的梅花，帽子在 art.js 里画。
s = clean((src / 'Cj.svg').read_text())
layers = {m[1]: m[2] for m in re.finditer(r'<symbol id="(\w)"[^>]*viewBox="0 0 1300 2000">(.*?)</symbol>', s, re.S)}
half = ''.join(re.sub(r'<use [^>]*>', '', layers[k]) for k in 'bcdefg')
(out / 'joker.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" width="650" height="500" viewBox="0 0 1300 1000" fill="#15161b">' + half + '</svg>')
for f in sorted(out.glob('*.svg')):
    print(f.name, f.stat().st_size)
