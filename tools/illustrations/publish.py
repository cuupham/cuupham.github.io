"""Agent-only exporter: consumes explicit reviewed external records; never selects scenes.
python3 tools/illustrations/publish.py /absolute/external/art-dir
"""
from pathlib import Path
from PIL import Image, ImageOps
import json,sys,hashlib,shutil
R=Path(__file__).resolve().parents[2]; O=Path(sys.argv[1]); sha=lambda b:hashlib.sha256(b).hexdigest()
freeze=json.loads((O/'text-freeze.json').read_text())
records=json.loads((O/'accepted.json').read_text())
for rec in records:
 if rec.get('exported'):continue
 assert rec['qa']['result']=='accepted' and rec['prompt'] and rec['reference_hashes']
 story=rec['story'];kind=rec['kind'];num=rec.get('chapter')
 if kind=='chapter':
  key=f'tap-1/chuong-{num}';f=next(s for s in freeze['stories'] if s['id']==story);c=next(c for c in f['chapters'] if c['key']==key)
  rec['chapter_version']=c['textHash'];rec['scene_anchor_hash']=c['paragraphHashes'][rec['anchor']-1]
  path=Path('assets/images/illustrations')/story/f'ch{num:03}.webp';dims=[(1280,720),(640,360)];budgets=[220000,80000]
 else:
  assert kind=='header';path=Path('assets/images/headers')/f'{story}.webp';dims=[(1280,460),(640,230)];budgets=[220000,80000]
 master=O/'masters'/story/(f'ch{num:03}.png' if num else 'header.png');master.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(rec['source'],master)
 im=Image.open(master).convert('RGB');ratio=dims[0][0]/dims[0][1]
 assert abs(im.width/im.height-ratio)<0.03 or (kind=='header' and rec.get('planned_center_crop')), 'Generate target ratio; no silent destructive crop'
 out=[]
 for (w,h),budget in zip(dims,budgets):
  dest=R/path if w==1280 else R/path.with_name(path.stem+'-640.webp');dest.parent.mkdir(parents=True,exist_ok=True)
  assert not dest.exists(),f'no silent overwrite: {dest}'
  q=86
  while True:
   ImageOps.fit(im,(w,h),method=Image.Resampling.LANCZOS).save(dest,'WEBP',quality=q,method=6)
   if dest.stat().st_size<=budget or q<=68:break
   q-=3
  assert dest.stat().st_size<=250000
  out.append({'path':str(dest.relative_to(R)),'width':w,'height':h,'bytes':dest.stat().st_size,'sha256':sha(dest.read_bytes()),'quality':q})
 art={k:out[0][k] for k in ['path','width','height']};art['alt']=rec['alt'];art['variants']=[{k:out[1][k] for k in ['path','width','height']}]
 if kind=='chapter':
  art['sauDoan']=rec['after_paragraph'];p=R/'data'/story/'tap-1'/f'chuong-{num}.js';s=p.read_text();assert 'CHUONG.minhHoa' not in s
  p.write_text(s+'\nCHUONG.minhHoa = '+json.dumps(art,ensure_ascii=False,indent=2)+';\n')
  rec['wired_page_url']=f'https://cuupham.github.io/truyen/read.html?story={story}&tap=tap-1&chuong=chuong-{num}'
 else:
  p=R/'data/stories.js';s=p.read_text();needle=f"    trangChiTiet: 'truyen/{story}.html',";assert s.count(needle)==1
  s=s.replace(needle,needle+'\n    anhDauTrang: '+json.dumps(art,ensure_ascii=False,indent=2).replace('\n','\n    ')+',');p.write_text(s)
  rec['wired_page_url']=f'https://cuupham.github.io/truyen/{story}.html'
 rec.update(exported=True,master=str(master),master_sha256=sha(master.read_bytes()),derivatives=out,supersedes=None)
(O/'accepted.json').write_text(json.dumps(records,ensure_ascii=False,indent=2)+'\n')
print('exported',sum(r.get('exported',False) for r in records),'artworks')
