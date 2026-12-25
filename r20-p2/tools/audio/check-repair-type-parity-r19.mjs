import ts from 'typescript';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const revision=process.argv[3]??'976f19dced3f229e292b639a438ca37863d82227';
const config=process.argv[2]??'tsconfig.json';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:8*1024*1024});
const oldFiles=new Set(git('ls-tree','-r','--name-only',revision,'src').trim().split('\n'));
const overlays=new Map();
for(const file of git('diff','--name-only',revision,'--','src').trim().split('\n')) {
 if(oldFiles.has(file)&&/\.tsx?$/.test(file))overlays.set(path.resolve(file),git('show',revision+':'+file));
}
const cfg=ts.readConfigFile(config,ts.sys.readFile);
const parsed=ts.parseJsonConfigFileContent(cfg.config,ts.sys,process.cwd());
function diagnostics(base){const host=ts.createCompilerHost(parsed.options),read=host.readFile;
 host.readFile=file=>base&&overlays.has(path.resolve(file))?overlays.get(path.resolve(file)):read(file);
 const roots=base?parsed.fileNames.filter(f=>{const rel=path.relative(process.cwd(),f);return !rel.startsWith('src/')||oldFiles.has(rel);}):parsed.fileNames;
 const program=ts.createProgram(roots,parsed.options,host);return ts.getPreEmitDiagnostics(program).map(d=>JSON.stringify({file:d.file?path.relative(process.cwd(),d.file.fileName):null,code:d.code,message:ts.flattenDiagnosticMessageText(d.messageText,'\n')})).sort();}
const base=diagnostics(true),candidate=diagnostics(false),equal=JSON.stringify(base)===JSON.stringify(candidate);
console.log(JSON.stringify({config,baseRevision:revision,base:base.length,candidate:candidate.length,normalizedDiagnosticMultisetIdentical:equal,
 comparison:'baseline source overlay vs working tree; file/code/message, ignoring shifted positions'},null,2));
if(!equal){console.error('new',candidate.filter(x=>!base.includes(x)));console.error('removed',base.filter(x=>!candidate.includes(x)));process.exitCode=1;}
