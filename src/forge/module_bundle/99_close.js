};
const __cache={};
function __norm(parts){const out=[];for(const p of parts){if(!p||p==='.')continue;if(p==='..')out.pop();else out.push(p)}return out.join('/')}
function __resolve(/** @type {string} */ from,spec){if(!spec.startsWith('.'))return spec;const base=from.split('/');base.pop();let id=__norm(base.concat(spec.split('/')));if(!/\.[cm]?[jt]s$/.test(id))id+='.ts';return id}
function __req(/** @type {string} */ id){if(__cache[id])return __cache[id].exports;const factory=__mods[id];if(!factory)throw new Error('Overlay module missing: '+id);const module={exports:{}};__cache[id]=module;factory(module,module.exports,spec=>__req(__resolve(id,spec)));return module.exports}
const __entry=__req("patch-entry.ts");
Object.defineProperty(__entry,'carrierSupportWorkerSource',{enumerable:false,value:()=>{
 const keys=[
  "module-source/src/features/l3lab/spectralForge/donorV2/projectionCarrierPlan.ts",
  "module-source/src/features/l3lab/spectralForge/donorV2/carrierContinuity.ts",
  "module-source/src/features/l3lab/spectralForge/donorV2/carrierSupportField.ts"
 ];
 const defs=keys.map(k=>JSON.stringify(k)+":"+__mods[k].toString()).join(",");
 return `const __ForgeF33=(()=>{const __mods={${defs}};const __cache={};${__norm.toString()};${__resolve.toString()};${__req.toString()};return {buildCarrierSupportPlan:__req(${JSON.stringify(keys[2])}).buildCarrierSupportPlan};})();`;
}});
return __entry;
})();