"""Batch authoring: stdin sections '=== title', paragraphs separated by blank lines.
Usage: python3 tools/story-batch/append-chapters.py STORY_ID FIRST < manuscript
Numbering remains global within tap-1; no overwrite; metadata rebuilt from modules.
"""
import json, pathlib, re, sys
root = pathlib.Path(__file__).resolve().parents[2]
sid, start = sys.argv[1], int(sys.argv[2])
folder = root / 'data' / sid
parts = re.split(r'^=== ', sys.stdin.read(), flags=re.M)[1:]
assert parts, 'empty manuscript'
for n, part in enumerate(parts, start):
    title, body = part.strip().split('\n', 1)
    paragraphs = [p.strip().replace('\n', ' ') for p in body.strip().split('\n\n') if p.strip()]
    assert len(paragraphs) >= 5, (n, 'chapter requires complete scene paragraphs')
    p = folder / 'tap-1' / f'chuong-{n}.js'
    assert not p.exists(), f'refuse overwrite: {p}'
    data = dict(id=f'chuong-{n}', soChuong=n, tieuDe=title, arc=f'arc-{(n-1)//30+1:02}', noiDung=paragraphs)
    p.write_text('export const CHUONG = ' + json.dumps(data, ensure_ascii=False, indent=2) + ';\n')
meta = json.loads((folder / 'series.json').read_text())
chapters = []
for p in sorted((folder / 'tap-1').glob('chuong-*.js'), key=lambda p:int(p.stem.split('-')[1])):
    c, _ = json.JSONDecoder().raw_decode(p.read_text().split('export const CHUONG = ', 1)[1])
    chapters.append({k:c[k] for k in ['id','soChuong','tieuDe','arc']})
info = {k:meta[k] for k in ['id','tieuDe','nhanVat','timeline','quanHe']}
info['mucTieuChuong'] = meta['target']
info['cacArc'] = meta['arcs']
info['tap1'] = dict(id='tap-1',tenTap='Tập 1 · '+meta['arcs'][0]['ten'],cacChuong=chapters)
# Status literals centralized in registry.
text = 'import { TRANG_THAI } from "../stories.js";\nexport const STORY_INFO = ' + json.dumps(info, ensure_ascii=False, indent=2) + ';\n'
text += 'STORY_INFO.trangThai = TRANG_THAI.DANG_RA;\nSTORY_INFO.tap1.trangThai = TRANG_THAI.DANG_RA;\n'
(folder / 'info.js').write_text(text)
print(sid, len(chapters), 'chapters;', sum(len(p.read_text().split()) for p in (folder / 'tap-1').glob('*.js')), 'module whitespace tokens')
