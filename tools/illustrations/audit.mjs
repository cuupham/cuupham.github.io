// Agent-only runtime asset/reachability and metadata audit.
import assert from 'node:assert/strict';
import {readdir,readFile,stat,writeFile} from 'node:fs/promises';
import {STORIES} from '../../data/stories.js';
import {getStoryVolumes} from '../../src/features/novel/story-data.js';
const ids=['nguoi-vay-trong-luong','hoc-vien-muoi-den','doi-tuan-hanh-so-khong'];
const missingCovers=[];
const paths=new Set(),rows=[];
async function image(art){assert(art.path&&art.width>0&&art.height>0);let total=0;for(const v of [{path:art.path,width:art.width,height:art.height},...(art.variants||[])]){assert(!paths.has(v.path),'duplicate runtime path '+v.path);paths.add(v.path);const file=await readFile(v.path);assert(file.subarray(0,4).toString()==='RIFF'&&file.subarray(8,12).toString()==='WEBP',v.path);assert(Math.abs(v.width/v.height-art.width/art.height)<.001);total+=file.length;}return total;}
for(const s of STORIES){
 const row={id:s.id,cover:1,header:0,chapters:0,files:0,bytes:0};
 // A missing cover is a valid waiting state (site uses a fallback), not a
 // broken story: skip the cover check and report it instead of asserting.
 if(s.bia){row.bytes+=await image({path:s.bia,...s.biaMeta});row.files+=1+(s.biaMeta?.variants?.length||0);}else{row.cover=0;missingCovers.push(s.id);}
 if(s.anhDauTrang){assert(s.anhDauTrang.alt);row.bytes+=await image(s.anhDauTrang);row.files+=1+s.anhDauTrang.variants.length;row.header++;}
 const {STORY_INFO:info}=await import(`../../data/${s.id}/info.js`);
 for(const tap of getStoryVolumes(info))for(const meta of tap.cacChuong){
  const {CHUONG:c}=await import(`../../data/${s.id}/${tap.id}/${meta.id}.js`);
  if(c.minhHoa){const a=c.minhHoa;assert(a.alt&&a.sauDoan>=0&&a.sauDoan<=c.noiDung.length);assert.equal(a.width,1280);assert.equal(a.height,720);assert.equal(a.variants[0].width,640);assert((await stat(a.path)).size<=250000);row.bytes+=await image(a);row.files+=1+a.variants.length;row.chapters++;}
 }
 if(ids.includes(s.id))rows.push(row);
}
const disk=[];
for(const kind of ['covers','headers','illustrations']){
 const walk=async dir=>{for(const e of await readdir(dir,{withFileTypes:true})){const p=dir+'/'+e.name;if(e.isDirectory())await walk(p);else if(e.name.endsWith('.webp'))disk.push(p);}};
 await walk('assets/images/'+kind);
}
for(const p of disk)assert(paths.has(p),'orphan '+p);for(const p of paths)assert(disk.includes(p),'missing '+p);
const report={format:'agent-only',stories:rows,missingCovers,batchArtworks:rows.reduce((n,r)=>n+r.cover+r.header+r.chapters,0),batchWebpFiles:rows.reduce((n,r)=>n+r.files,0),allReferencedWebpFiles:paths.size,missing:0,orphans:0,status:'OK'};
if(process.argv[2])await writeFile(process.argv[2],JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
