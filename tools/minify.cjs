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

function unescapeJsStringLiteral(raw, quote) {
 let out = '';
 for (let i = 0; i < raw.length; i++) {
  const ch = raw[i];
  if (ch !== '\\') {
   out += ch;
   continue;
  }
  if (i + 1 >= raw.length) throw new Error('unterminated escape in worklet string');
  const next = raw[++i];
  if (next === 'n') out += '\n';
  else if (next === 'r') out += '\r';
  else if (next === 't') out += '\t';
  else if (next === 'b') out += '\b';
  else if (next === 'f') out += '\f';
  else if (next === 'v') out += '\v';
  else if (next === '0') out += '\0';
  else if (next === '\n') { /* line continuation */ }
  else if (next === '\r') { if (raw[i + 1] === '\n') i++; }
  else if (next === 'x') {
   const hex = raw.slice(i + 1, i + 3);
   if (!/^[0-9a-fA-F]{2}$/.test(hex)) throw new Error('invalid hex escape in worklet string');
   out += String.fromCharCode(parseInt(hex, 16));
   i += 2;
  } else if (next === 'u') {
   if (raw[i + 1] === '{') {
    const close = raw.indexOf('}', i + 2);
    if (close < 0) throw new Error('unterminated unicode escape in worklet string');
    const cp = parseInt(raw.slice(i + 2, close), 16);
    out += String.fromCodePoint(cp);
    i = close;
   } else {
    const hex = raw.slice(i + 1, i + 5);
    if (!/^[0-9a-fA-F]{4}$/.test(hex)) throw new Error('invalid unicode escape in worklet string');
    out += String.fromCharCode(parseInt(hex, 16));
    i += 4;
   }
  } else if (next === '\\' || next === quote || next === '\'' || next === '"' || next === '`' || next === '$') {
   out += next;
  } else {
   out += next;
  }
 }
 return out;
}

function scanQuotedLiteral(code, startIdx) {
 const quote = code[startIdx];
 for (let i = startIdx + 1; i < code.length; i++) {
  const ch = code[i];
  if (ch === '\\') { i++; continue; }
  if (ch === quote) return { endIdx: i + 1, raw: code.slice(startIdx + 1, i) };
 }
 throw new Error('unterminated quoted worklet string');
}

function scanTemplateLiteral(code, startIdx, isRaw) {
 const segments = [];
 const exprs = [];
 let segStart = startIdx + 1;
 for (let i = startIdx + 1; i < code.length; i++) {
  const ch = code[i];
  if (ch === '\\') { i++; continue; }
  if (ch === '`') {
   segments.push(code.slice(segStart, i));
   return { endIdx: i + 1, segments, exprs, isRaw };
  }
  if (ch === '$' && code[i + 1] === '{') {
   segments.push(code.slice(segStart, i));
   let depth = 1;
   let j = i + 2;
   while (j < code.length && depth > 0) {
    const c = code[j];
    if (c === '\\') { j += 2; continue; }
    if (c === '{') depth++;
    else if (c === '}') depth--;
    j++;
   }
   if (depth !== 0) throw new Error('unterminated template interpolation in worklet string');
   exprs.push(code.slice(i + 2, j - 1));
   segStart = j;
   i = j - 1;
  }
 }
 throw new Error('unterminated template worklet string');
}

function compactMarkedWorkletStrings(code, esbuildApi) {
 if (!code.includes(WORKLET_MARKER)) return code;
 const api = esbuildApi || esbuild;
 const parts = [];
 let cursor = 0;
 let idx;
 while ((idx = code.indexOf(WORKLET_MARKER, cursor)) !== -1) {
  parts.push(code.slice(cursor, idx));
  let pos = idx + WORKLET_MARKER.length;
  while (pos < code.length && /\s/.test(code[pos])) pos++;
  if (
    code[pos] !== '\'' &&
    code[pos] !== '"' &&
    code[pos] !== '`' &&
    !(code.startsWith('String.raw', pos) && code[pos + 10] === '`')
  ) {
    const lhsMatch = /^(?:(?:const|let|var)\s+)?[A-Za-z_$][\w$]*\s*=\s*/.exec(code.slice(pos));
    if (lhsMatch) {
      parts.push(lhsMatch[0]);
      pos += lhsMatch[0].length;
    }
  }
  let isStringRaw = false;
  if (code.startsWith('String.raw', pos) && code[pos + 10] === '`') {
   isStringRaw = true;
   pos += 10;
  }
  const ch = code[pos];
  if (ch === '\'' || ch === '"') {
   const lit = scanQuotedLiteral(code, pos);
   const src = unescapeJsStringLiteral(lit.raw, ch);
   const min = api.transformSync(src, {
    loader: 'js', charset: 'utf8', legalComments: 'none', target: 'es2022',
    minifyWhitespace: true, minifySyntax: true, minifyIdentifiers: false,
   }).code.trim();
   parts.push(JSON.stringify(min));
   cursor = lit.endIdx;
  } else if (ch === '`') {
   const tpl = scanTemplateLiteral(code, pos, isStringRaw);
   if (tpl.exprs.length === 0) {
    const src = isStringRaw ? tpl.segments[0] : unescapeJsStringLiteral(tpl.segments[0], '`');
    const min = api.transformSync(src, {
     loader: 'js', charset: 'utf8', legalComments: 'none', target: 'es2022',
     minifyWhitespace: true, minifySyntax: true, minifyIdentifiers: false,
    }).code.trim();
    parts.push(JSON.stringify(min));
   } else {
    const tokens = tpl.exprs.map((_, k) => `__XEN_WK_TPL_SLOT_${k}__`);
    let assembled = '';
    for (let k = 0; k < tpl.segments.length; k++) {
     const seg = isStringRaw ? tpl.segments[k] : unescapeJsStringLiteral(tpl.segments[k], '`');
     for (const tok of tokens) {
      if (seg.includes(tok)) throw new Error('placeholder collision in worklet template: ' + tok);
     }
     assembled += seg;
     if (k < tokens.length) assembled += tokens[k];
    }
    const min = api.transformSync(assembled, {
     loader: 'js', charset: 'utf8', legalComments: 'none', target: 'es2022',
     minifyWhitespace: true, minifySyntax: true, minifyIdentifiers: false,
    }).code.trim();
    let escaped = min.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
    for (let k = 0; k < tokens.length; k++) {
     const tok = tokens[k];
     const first = escaped.indexOf(tok);
     if (first < 0 || escaped.indexOf(tok, first + tok.length) >= 0) {
      throw new Error('worklet template interpolation mismatch for ' + tok);
     }
     escaped = escaped.slice(0, first) + '${' + tpl.exprs[k] + '}' + escaped.slice(first + tok.length);
    }
    parts.push('`' + escaped + '`');
   }
   cursor = tpl.endIdx;
  } else {
   throw new Error('/* @xen-minify-worklet */ must immediately precede a string or template literal');
  }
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
     const preCompacted=compactMarkedWorkletStrings(body,api);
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
