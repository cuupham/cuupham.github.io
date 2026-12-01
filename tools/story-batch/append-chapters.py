"""Agent-only serial authoring; global numbering, 30 chapters/volume, no overwrite.
Usage: python3 tools/story-batch/append-chapters.py STORY_ID FIRST < manuscript
"""
import json, pathlib, re, sys
root = pathlib.Path(__file__).resolve().parents[2]
sid, start = sys.argv[1], int(sys.argv[2]);folder = root / 'data' / sid
parts = re.split(r'^=== ', sys.stdin.read(), flags=re.M)[1:]
assert parts, 'empty manuscript'
for n, part in enumerate(parts, start):
    title, body = part.strip().split('\n', 1)
    paragraphs = [p.strip().replace('\n', ' ') for p in body.strip().split('\n\n') if p.strip()]
    assert len(paragraphs) >= 5 and len(' '.join(paragraphs)) >= 600, (n, 'chapter floor')
    assert not list(folder.glob(f'tap-*/chuong-{n}.js')), f'refuse duplicate chapter {n}'
    p = folder / f'tap-{(n+29)//30}' / f'chuong-{n}.js';p.parent.mkdir(exist_ok=True)
    data = dict(id=f'chuong-{n}', soChuong=n, tieuDe=title, arc=f'arc-{(n-1)//30+1:02}', noiDung=paragraphs)
    p.write_text('export const CHUONG = ' + json.dumps(data, ensure_ascii=False, indent=2) + ';\n')
meta = json.loads((folder / 'series.json').read_text())
chapters = []
for p in sorted(folder.glob('tap-*/chuong-*.js'), key=lambda p:int(p.stem.split('-')[1])):
    c, _ = json.JSONDecoder().raw_decode(p.read_text().split('export const CHUONG = ', 1)[1])
    chapters.append({k:c[k] for k in ['id','soChuong','tieuDe','arc']})
assert len({c['soChuong'] for c in chapters}) == len(chapters), 'duplicate chapter numbers'
info = {k:meta[k] for k in ['id','tieuDe','nhanVat','timeline','quanHe']}
info['mucTieuChuong'] = meta['target'];info['cacArc'] = meta['arcs']
volumes = sorted({(c['soChuong']+29)//30 for c in chapters})
for k in volumes:
    info[f'tap{k}'] = dict(id=f'tap-{k}',tenTap=f'Tập {k} · '+meta['arcs'][k-1]['ten'],cacChuong=[c for c in chapters if (c['soChuong']+29)//30==k])
text = 'import { TRANG_THAI } from "../stories.js";\nexport const STORY_INFO = ' + json.dumps(info, ensure_ascii=False, indent=2) + ';\n'
text += 'STORY_INFO.trangThai = TRANG_THAI.DANG_RA;\n'
for k in volumes:text += f'STORY_INFO.tap{k}.trangThai = TRANG_THAI.DANG_RA;\n'
(folder / 'info.js').write_text(text)
registry=root/'data/stories.js';s=registry.read_text()
s,count=re.subn(r"(id: '"+re.escape(sid)+r"'[\s\S]*?cacTap: )\[[^\]]*\]",lambda m:m[1]+'['+', '.join(repr(f'tap-{k}') for k in volumes)+']',s)
assert count==1;registry.write_text(s)
print(sid,len(chapters),'chapters;',len(volumes),'volumes')
