'use strict';
/* MIN-01: compacts the built page for delivery (called by tools/build.py; reads HTML on stdin, writes HTML to stdout).
 * - <script> (classic) and <script type="module">: whitespace, comments and syntax minified by esbuild; NAMES ARE KEPT
 *   (room/function payloads are evaluated by direct eval in the module scope and refer to module names; tests and the probe
 *   build address functions by name).
 * - room and function payloads (application/x-xensonar-room / -function): whitespace and comments only. Their completion value
 *   is what eval returns, so syntax rewriting is not allowed there.
 * - <style>: CSS minified.
 * Everything else (markup, other script types) is copied unchanged. esbuild is pinned in tools/slim/package.json, so the output
 * is reproducible (CI: npm ci --prefix tools/slim). */
let esbuild=null;
try{esbuild=require('./slim/node_modules/esbuild')}catch{try{esbuild=require('esbuild')}catch{}}
const WORKLET_MARKER = '/* @xen-minify-worklet */';

function loadBuildDependency(name) {
 try {
  return require('./slim/node_modules/' + name);
 } catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND') throw error;
  return require(name);
 }
}

function compactWorklet(source, api) {
 return api.transformSync(source, {
  loader: 'js', charset: 'utf8', legalComments: 'none', target: 'es2022',
  minifyWhitespace: true, minifySyntax: true, minifyIdentifiers: false,
 }).code.trim();
}

function compactTemplate(template, raw, code, api) {
 const segments = template.quasis.map(({ value }) => raw ? value.raw : value.cooked);
 if (segments.some((segment) => segment === null)) throw new Error('invalid escape in worklet template');
 if (!template.expressions.length) return JSON.stringify(compactWorklet(segments[0], api));

 // Keep each host expression opaque while esbuild processes the worker source.
 const prefix = '__XEN_WK_TPL_SLOT_';
 if (segments.some((segment) => segment.includes(prefix))) {
  throw new Error('placeholder collision in worklet template');
 }
 const expressions = template.expressions.map((_, i) => {
  // Acorn excludes outer parentheses from expression ranges. Use the actual gap
  // between the quasis to preserve comments, parentheses, and line breaks.
  const from = template.quasis[i].end + 2;
  const to = template.quasis[i + 1].start - 1;
  return code.slice(from, to);
 });
 const joined = segments.map((segment, i) => segment + (i < expressions.length ? prefix + i + '__' : '')).join('');
 const compacted = compactWorklet(joined, api).replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
 let nextExpression = 0;
 const restored = compacted.replace(/__XEN_WK_TPL_SLOT_(\d+)__/g, (token, index) => {
  const i = Number(index);
  if (i !== nextExpression || i >= expressions.length) {
   throw new Error('worklet template interpolation is duplicated or out of order: ' + token);
  }
  nextExpression++;
  return '${' + expressions[i] + '}';
 });
 if (nextExpression !== expressions.length) throw new Error('worklet template interpolation lost during compaction');
 return '`' + restored + '`';
}

function compactMarkedWorkletStrings(code, esbuildApi, sourceType = 'script') {
 if (!code.includes(WORKLET_MARKER)) return code;
 const api = esbuildApi || esbuild;
 const acorn = loadBuildDependency('acorn');
 const walk = loadBuildDependency('acorn-walk');
 const comments = [];
 const ast = acorn.parse(code, {
  ecmaVersion: 'latest', sourceType, allowReturnOutsideFunction: true,
  onComment(block, _text, start, end) {
   if (block && code.slice(start, end) === WORKLET_MARKER) comments.push({ start, end });
  },
 });
 if (!comments.length) return code;

 const markers = comments.map(({ start, end }) => {
  const after = code.slice(end);
  // A marker may also precede a declaration or a simple assignment.
  const assignment = /^\s*(?:(?:const|let|var)\s+)?[$\w]+\s*=\s*/.exec(after);
  const position = end + (assignment?.[0].length ?? /^\s*/.exec(after)[0].length);
  return { start, end, position };
 });
 const wanted = new Set(markers.map(({ position }) => position));
 const literals = new Map();
 walk.simple(ast, {
  Literal(node) {
   if (wanted.has(node.start) && typeof node.value === 'string') literals.set(node.start, node);
  },
  TemplateLiteral(node) {
   if (wanted.has(node.start)) literals.set(node.start, node);
  },
  TaggedTemplateExpression(node) {
   literals.delete(node.quasi.start);
   if (!wanted.has(node.start)) return;
   const { tag } = node;
   if (tag.type === 'MemberExpression' && !tag.computed &&
       tag.object.type === 'Identifier' && tag.object.name === 'String' &&
       tag.property.type === 'Identifier' && tag.property.name === 'raw') {
    literals.set(node.start, node);
   }
  },
 });

 const parts = [];
 let cursor = 0;
 for (const { start, end, position } of markers) {
  const node = literals.get(position);
  if (!node) throw new Error(WORKLET_MARKER + ' must precede a string, template, or String.raw template');
  if (start < cursor) throw new Error('nested worklet compaction markers are not supported');
  const raw = node.type === 'TaggedTemplateExpression';
  const compacted = node.type === 'Literal'
   ? JSON.stringify(compactWorklet(node.value, api))
   : compactTemplate(raw ? node.quasi : node, raw, code, api);
  parts.push(code.slice(cursor, start), code.slice(end, position), compacted);
  cursor = node.end;
 }
 parts.push(code.slice(cursor));
 return parts.join('');
}

async function compactHtmlInput(input, esbuildApi) {
 const api = esbuildApi || esbuild;
 const parts=[];let last=0;const re=/<(script|style)\b([^>]*)>/gi;let m;
 while((m=re.exec(input))){
  const tag=m[1].toLowerCase(),attrs=m[2],start=m.index+m[0].length,rest=input.slice(start),end=rest.search(new RegExp('</'+tag+'\\s*>','i'));
  if(end<0)throw Error('unterminated <'+tag+'>');
  const body=input.slice(start,start+end);parts.push(input.slice(last,start));
  let out=body;
  if(body.trim()){
   if(tag==='style')out=(await api.transform(body,{loader:'css',minify:true,charset:'utf8',legalComments:'none'})).code.trim();
   else{
    const type=(attrs.match(/type="([^"]*)"/)||[])[1]||'';
    const room=type==='application/x-xensonar-room'||type==='application/x-xensonar-chunk',island=type==='application/x-xensonar-function';
    if(type===''||type==='module'||/javascript/.test(type)||room||island){
     const preCompacted=compactMarkedWorkletStrings(body,api,type==='module'?'module':'script');
     const code=island?'__xenIsland=(\n'+preCompacted+'\n);':preCompacted; // a function payload is an expression: minify it as the right side of an assignment
     let r=(await api.transform(code,{loader:'js',charset:'utf8',legalComments:'none',target:'es2022',treeShaking:false,
      format:type==='module'?'esm':undefined,minifyWhitespace:true,minifySyntax:!(room||island),minifyIdentifiers:false})).code.trim();
     if(island){if(!r.startsWith('__xenIsland=')||!r.endsWith(';'))throw Error('unexpected function payload shape');r=r.slice('__xenIsland='.length,-1)}
     out=r;
    }
   }
   if(new RegExp('</'+tag,'i').test(out))throw Error('minified <'+tag+'> would contain its own end tag');
  }
  parts.push(out);last=start+end;re.lastIndex=last;
 }
 parts.push(input.slice(last));
 return parts.join('');
}

if (require.main === module) {
 const input=require('fs').readFileSync(0,'utf8');
 if(!esbuild){
  process.stderr.write('[minify] esbuild is not installed, the page cannot be compacted. Run `npm ci --prefix tools/slim` first (or build with --plain).\n');
  process.exit(1);
 }
 compactHtmlInput(input, esbuild)
  .then((out) => process.stdout.write(out))
  .catch((e) => { console.error('[minify] ' + (e.message || e)); process.exit(1); });
}

module.exports = { compactMarkedWorkletStrings, compactHtmlInput, WORKLET_MARKER };
