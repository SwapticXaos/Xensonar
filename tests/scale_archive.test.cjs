'use strict';
// Scale Archive without a browser: the starter set holds what its names promise, a ZIP archive is read (stored and compressed, Latin-1),
// damaged files are refused, and search and filters find the right scales.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),zlib=require('node:zlib');
const ROOT=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(ROOT,f),'utf8'),plain=x=>JSON.parse(JSON.stringify(x));
const scala=read('src/myzel/01c_scala_tuning_and_workbench.js');
const box={location:{protocol:'file:'},console,TextDecoder,Blob,DecompressionStream,Uint8Array,Intl};vm.createContext(box);
vm.runInContext(scala.slice(0,scala.indexOf('function __xenScalaImport('))+read('src/scalearchive/01_archive.js')+read('src/scalearchive/02_starter.js')+';globalThis.A={readScaleZip,scaleRow,describeScale,foldScale,findScales,archiveRows,starterRows,scaleFile,parse:__xenScalaParse}',box);
const A=box.A,starter=A.starterRows().map(r=>A.describeScale(r,'starter')),pitches=name=>{const s=starter.find(x=>x.name===name);assert.ok(s,name);const q=A.parse(A.scaleFile(s),name);return [...q.stepCents,q.periodCents]};
const cents=r=>1200*Math.log2(r),has=(name,c,tol=.01)=>assert.ok(pitches(name).some(x=>Math.abs(x-c)<tol),`${name} has ${c}: ${pitches(name)}`);
function zip(files){
 const parts=[],dir=[];let at=0;
 for(const [name,data,method=8,flags=0] of files){const n=Buffer.from(name),d=Buffer.isBuffer(data)?data:Buffer.from(data),p=method?zlib.deflateRawSync(d):d,l=Buffer.alloc(30),c=Buffer.alloc(46);
  l.writeUInt32LE(0x04034b50,0);l.writeUInt16LE(method,8);l.writeUInt32LE(p.length,18);l.writeUInt32LE(d.length,22);l.writeUInt16LE(n.length,26);
  c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(flags,8);c.writeUInt16LE(method,10);c.writeUInt32LE(p.length,20);c.writeUInt32LE(d.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(at,42);
  parts.push(l,n,p);dir.push(c,n);at+=30+n.length+p.length}
 const d=Buffer.concat(dir),e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50,0);e.writeUInt16LE(files.length,8);e.writeUInt16LE(files.length,10);e.writeUInt32LE(d.length,12);e.writeUInt32LE(at,16);
 const all=Buffer.concat([...parts,d,e]);return all.buffer.slice(all.byteOffset,all.byteOffset+all.length);
}
test('starter set: every scale is a usable grid, names are unique, numbers in names are the numbers of tones',()=>{
 assert.ok(starter.length>=60,String(starter.length));assert.equal(new Set(starter.map(s=>s.name)).size,starter.length);
 for(const s of starter){assert.equal(s.problem,'',s.name);const q=A.parse(A.scaleFile(s),s.name);assert.equal(q.ignored,0,s.name);assert.ok(q.stepCents.every((c,i)=>!i||c-q.stepCents[i-1]>1),s.name+' ascends')}
 for(const s of starter){const n=/(?:^| )(\d+)(?: equal)?$/.exec(s.name);if(n&&!/Harmonics|Subharmonics|Diamond|Hexany|Dekany|Eikosany/.test(s.name))assert.equal(s.tones,+n[1],s.name)}
 for(const [name,n] of [['Diamond 7',13],['Diamond 11',29],['Hexany 1 3 5 7',6],['Dekany 1 3 5 7 11',10],['Eikosany 1 3 5 7 9 11',20],['Harmonics 16-32',16],['Well-Tuned Piano',12],['Bohlen-Pierce just',13]])assert.equal(pitches(name).length-1,n,name);
});
test('starter set: landmarks of the historical tunings',()=>{
 has('Meantone 1/4 comma',cents(5/4));has('Meantone 1/3 comma',cents(6/5));has('Kirnberger III',cents(5/4));has('Kirnberger III',cents(4/3));
 const w=[0,90.225,192.18,294.135,390.225,498.045,588.27,696.09,792.18,888.27,996.09,1092.18,1200];pitches('Werckmeister III').forEach((c,i)=>assert.ok(Math.abs(c-w[i])<.01,'Werckmeister III '+i+': '+c));
 const v=[0,94.135,196.09,298.045,392.18,501.955,592.18,698.045,796.09,894.135,1000,1090.225,1200];pitches('Vallotti').forEach((c,i)=>assert.ok(Math.abs(c-v[i])<.01,'Vallotti '+i+': '+c));
 has('Young II',cents(4/3));has('Golden meantone',696.2145);has('Pythagorean 12',cents(729/512));has('Pythagorean 17',cents(8192/6561));
 for(const p of pitches('Partch 43'))has('Partch 43',1200-p);assert.equal(starter.find(s=>s.name==='Bohlen-Pierce Lambda').period,'tritave');assert.equal(starter.find(s=>s.name==='Carlos Alpha').period,'other');
});
test('a ZIP archive: folders, compressed and stored files, old encodings; other files are left alone',async()=>{
 const files=await A.readScaleZip(zip([['scl/a.scl','! a\n!\nFirst\n 2\n!\n 3/2\n 2/1\n'],['readme.txt','hello'],['b.SCL',Buffer.from('Tempérament\r\n 1\r\n 2/1\r\n','latin1'),0],['__MACOSX/._a.scl','x']]));
 assert.deepEqual(plain(files.map(f=>f.name)),['a.scl','b.SCL']);
 assert.deepEqual(plain(A.scaleRow('a.scl',files[0].text)),{name:'a',description:'First',pitches:'3/2 2/1'});assert.equal(A.scaleRow('b.SCL',files[1].text).description,'Tempérament');
 assert.equal(A.scaleRow('x.scl','just a line'),null);assert.equal(A.scaleRow('x.scl','Name\n 3\n 3/2\n 2/1'),null);
});
test('damaged or foreign files are refused with a reason',async()=>{
 const good=zip([['a.scl','A\n 1\n 2/1\n']]);
 await assert.rejects(A.readScaleZip(new ArrayBuffer(10)),/not a complete ZIP/);await assert.rejects(A.readScaleZip(good.slice(0,40)),/not a complete ZIP/);
 const bad=good.slice(0);new DataView(bad).setUint32(bad.byteLength-22+16,5,true);await assert.rejects(A.readScaleZip(bad),/damaged/);
 const broken=good.slice(0);new Uint8Array(broken).fill(255,35,40);await assert.rejects(A.readScaleZip(broken));
 await assert.rejects(A.readScaleZip(zip([['a.scl','A\n 1\n 2/1\n',8,1]])),/encrypted/);
});
test('the archive next to the page: the real file is complete, unchanged and readable',{skip:!fs.existsSync(path.join(ROOT,'public/scales/scales.zip'))},async()=>{
 const data=fs.readFileSync(path.join(ROOT,'public/scales/scales.zip'));assert.equal(require('node:crypto').createHash('sha256').update(data).digest('hex'),'d2218f2fa6acd3b11c116e0626bd178af927636e2ed26d0ab7a4c27741b97b9a');
 const rows=(await A.readScaleZip(data.buffer.slice(data.byteOffset,data.byteOffset+data.length))).map(f=>A.scaleRow(f.name,f.text));assert.equal(rows.length,5401);assert.ok(rows.every(Boolean));
 const scales=rows.map(r=>A.describeScale(r,'archive')),refused=scales.filter(s=>s.problem);assert.deepEqual(plain(refused.map(s=>s.name)),[],'every scale of the archive can be a grid');
 for(const s of scales){const row=s.foldFirst?s.folded:s.written,q=A.parse(A.scaleFile(row),row.name);assert.equal(s.tones,q.stepCents.length);if(s.foldFirst){assert.equal(q.ignored,0,s.name);assert.ok(q.periodCents<2000,s.name)}}
 const by=n=>scales.find(s=>s.name===n);assert.ok(by('solar').foldFirst);assert.equal(by('solar').tones,9);assert.ok(!by('cet88d').foldFirst,'equal steps stay as they are');assert.ok(!by('mbira_gondo').foldFirst);
 console.log('folded first:',scales.filter(s=>s.foldFirst).length);
 assert.match(read('.github/workflows/deploy-pages.yml'),/cp -r public\/scales _site\/scales/);
});
test('lists of pitches over many octaves are moved into one; ratios stay ratios, usual scales stay as they are',()=>{
 const fold=p=>A.foldScale({name:'x',description:'X',pitches:p})?.pitches??null;
 assert.equal(fold('3/2 2/1'),null);assert.equal(fold('5/3 3/1'),null);assert.equal(fold('100.0 701.955'),null);
 assert.equal(fold('2/1 3/1 5/1 7/1 11/1'),'5/4 11/8 3/2 7/4 2/1');assert.equal(fold('5/2 1/6 3/1'),'3/2 5/2 3/1','the tritave stays the period');
 assert.equal(fold('-498.045 5/2 2/1'),'5/4 701.95500 2/1');assert.equal(fold('1300.0 4800.0 6100.5'),'100.00000 100.50000 2/1');
});
test('search and filters',()=>{
 const scales=[...starter,...[['zarlino','Ptolemy / Zarlino, tempérament','9/8 5/4 4/3 3/2 5/3 15/8 2/1'],['down','goes down','4/5 1/2'],['odd','with 3/1 inside','3/1 3/2 2/1']].map(([name,description,pitches])=>A.describeScale({name,description,pitches},'archive'))];
 const find=f=>plain(A.findScales(scales,{text:'',source:'',period:'',just:false,from:'',to:'',sort:'name',...f}).map(s=>s.name));
 assert.equal(find({}).length,scales.length);assert.deepEqual(find({text:'zarlino'}),['zarlino','Meantone 2/7 comma','odd'].filter(n=>n!=='odd'));assert.deepEqual(find({text:'TEMPERAMENT ptolemy'}),['zarlino']);
 assert.deepEqual(find({period:'tritave'}),['Bohlen-Pierce just','Bohlen-Pierce Lambda']);assert.deepEqual(find({from:'40',to:'43'}),['41 equal','43 equal','Partch 43']);
 assert.ok(find({just:true}).every(n=>!/equal|Meantone/.test(n)));assert.equal(find({sort:'tones',source:'starter'})[0],'5 equal');
 const down=scales.find(s=>s.name==='down');assert.equal(down.written,null);assert.equal(down.folded.pitches,'8/5 2/1');assert.equal(down.problem,'');
});
