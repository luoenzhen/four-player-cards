"""把 FluffyStuff 的麻将牌面（CC0）整理成 img/tiles.json。

用法：python3 -I tools/build-tiles.py riichi.js img/tiles.json
只当文字读，不运行；出现白名单以外的标签或属性就停下。
"""
import json, re, sys, xml.etree.ElementTree as ET

TAGS = {'g', 'path', 'circle', 'ellipse', 'rect', 'use', 'defs', 'line', 'polygon', 'polyline', 'mask', 'clipPath'}
text = open(sys.argv[1], encoding='utf-8').read()
block = text[text.index('faces: {'):text.index('red: {')]
out = []
for i, key in enumerate('abcdefghijklmnopqrstuvwxyzABCDEFG'):
    m = re.search(rf"^\s+{key}: '([^'\\]*)',$", block, re.M)
    if not m:
        sys.exit('no ' + key)
    body = m.group(1)
    root = ET.fromstring(f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">{body}</svg>')
    for e in root.iter():
        tag = e.tag.split('}')[1]
        if tag != 'svg' and tag not in TAGS:
            sys.exit(f'{key}: <{tag}>')
        for a, v in e.attrib.items():
            if a.startswith('on') or ('href' in a and not v.startswith('#')) or 'javascript' in v or ('url(' in v and 'url(#' not in v):
                sys.exit(f'{key}: {a}={v[:40]}')
    out.append(body)

# 花牌上的字：思源宋体（OFL）的轮廓，放进 100×100 的格子
from fontTools.ttLib import TTCollection
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
font = next(f for f in TTCollection(sys.argv[3]).fonts if 'SC' in f['name'].getDebugName(1))
glyphs, cmap = font.getGlyphSet(), font.getBestCmap()
word = {}
for ch in '春夏秋冬梅兰竹菊':
    pen = SVGPathPen(glyphs, ntos=lambda v: f'{v:.1f}'.rstrip('0').rstrip('.'))
    glyphs[cmap[ord(ch)]].draw(TransformPen(pen, (0.1, 0, 0, -0.1, 0, 88)))
    word[ch] = pen.getCommands()
out = {'faces': out, 'words': word}
json.dump(out, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(out['faces']), 'faces', len(word), 'words')
