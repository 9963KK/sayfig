// One assertion language for both tiers: the offline cases that call the built
// package, and the live scenarios that put a real model in front of it.
// Everything here is plain data in, plain data out. No package imports.

/** JSON view of a result: drops functions and undefined fields, keeps null. */
export function plain(value){
  return value===undefined?undefined:JSON.parse(JSON.stringify(value));
}

// Deep equality. The order of an object's keys does not matter, the order of an array does.
const canon=v=>Array.isArray(v)?v.map(canon):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canon(v[k])])):v;
const same=(a,b)=>JSON.stringify(canon(a))===JSON.stringify(canon(b));
const kind=v=>v===null?'null':Array.isArray(v)?'array':typeof v;

/** "block.items[*].value", "spec.blocks[-1].type", "" for the result itself. */
export function at(root,path){
  const steps=[];
  for(const part of path.split('.')){
    if(!part&&!path)break;
    const m=part.match(/^([^[\]]*)((?:\[(?:\*|-?\d+)\])*)$/);
    if(!m)throw Error('Unreadable path: '+path);
    if(m[1])steps.push(m[1]);
    for(const index of m[2].matchAll(/\[(\*|-?\d+)\]/g))steps.push(index[1]==='*'?'*':Number(index[1]));
  }
  const walk=(value,i)=>{
    if(i===steps.length)return value;
    const step=steps[i];
    if(value===null||value===undefined)return undefined;
    if(step==='*')return Array.isArray(value)?value.map(item=>walk(item,i+1)):undefined;
    if(typeof step==='number')return Array.isArray(value)||typeof value==='string'?walk(value.at(step),i+1):undefined;
    return typeof value==='object'||typeof value==='string'?walk(value[step],i+1):undefined;
  };
  return walk(root,0);
}

const ops={
  equals:(v,x)=>same(v,x),
  in:(v,x)=>x.some(item=>same(v,item)),
  matches:(v,x)=>typeof v==='string'&&new RegExp(x,'u').test(v),
  // A string holds a substring. An array holds an equal element.
  // The same elements in any order, each as many times.
  members:(v,x)=>Array.isArray(v)&&v.length===x.length&&same(v.map(i=>JSON.stringify(canon(i))).sort(),x.map(i=>JSON.stringify(canon(i))).sort()),
  includes:(v,x)=>typeof v==='string'?typeof x==='string'&&v.includes(x):Array.isArray(v)&&v.some(item=>same(item,x)),
  exists:(v,x)=>(v!==undefined&&v!==null)===x,
  type:(v,x)=>kind(v)===x,
  min:(v,x)=>typeof v==='number'&&v>=x,
  max:(v,x)=>typeof v==='number'&&v<=x,
  approx:(v,x,a)=>typeof v==='number'&&Math.abs(v-x)<=(a.tolerance??1e-9)
};
const shape={
  equals:()=>true,in:Array.isArray,members:Array.isArray,matches:x=>typeof x==='string',includes:()=>true,exists:x=>typeof x==='boolean',
  type:x=>['string','number','boolean','array','object','null','undefined'].includes(x),
  min:Number.isFinite,max:Number.isFinite,approx:Number.isFinite
};
const extras=new Set(['path','not','tolerance']);

/** Problems with how an assertion is written, before anything runs. */
export function assertionProblems(list,roots){
  if(!Array.isArray(list)||!list.length)return ['expect must be a non-empty array'];
  const problems=[];
  list.forEach((a,i)=>{
    const where='expect['+i+']';
    if(!a||typeof a!=='object'||Array.isArray(a))return problems.push(where+' must be an object');
    for(const group of ['any','all'])if(a[group]!==undefined){
      if(Object.keys(a).length!==1)return problems.push(where+': '+group+' stands alone');
      return problems.push(...assertionProblems(a[group],roots).map(p=>where+'.'+group+' '+p));
    }
    if(typeof a.path!=='string')return problems.push(where+' needs a path');
    try{at({},a.path)}catch(e){problems.push(where+': '+e.message)}
    if(roots&&!roots.includes(a.path.split(/[.[]/)[0]))problems.push(where+': path must start with '+roots.join(', '));
    const used=Object.keys(a).filter(k=>k in ops);
    if(used.length!==1)return problems.push(where+' needs exactly one of '+Object.keys(ops).join(', '));
    const [op]=used;
    if(!shape[op](a[op]))problems.push(where+': wrong value for '+op);
    if(op==='matches')try{new RegExp(a[op],'u')}catch{problems.push(where+': invalid regular expression')}
    for(const key of Object.keys(a))if(!(key in ops)&&!extras.has(key))problems.push(where+': unknown key '+key);
    if(a.not!==undefined&&typeof a.not!=='boolean')problems.push(where+': not must be true or false');
  });
  return problems;
}

/** Every assertion that does not hold, with what was found at its path. */
export function failures(result,list){
  const failed=[];
  for(const a of list){
    if(a.any){
      // Holds when at least one alternative holds. Report them all otherwise.
      const tried=a.any.map(x=>failures(result,[x]));
      if(tried.every(f=>f.length))failed.push({any:tried.flat()});
      continue;
    }
    // A group that must hold together, for use as one alternative inside any.
    if(a.all){failed.push(...failures(result,a.all));continue}
    const op=Object.keys(a).find(k=>k in ops);
    const actual=at(result,a.path);
    if(ops[op](actual,a[op],a)===!a.not)continue;
    failed.push({path:a.path,[a.not?'not '+op:op]:a[op],actual:actual===undefined?'(nothing)':actual});
  }
  return failed;
}

const tag=/^[a-z][a-z0-9-]*:[A-Za-z0-9][A-Za-z0-9.+-]*$/;
/** Fields every case shares, in either tier. */
export function commonProblems(c,suite,allowed){
  const problems=[];
  if(!c||typeof c!=='object'||Array.isArray(c))return ['a case must be a JSON object'];
  if(typeof c.id!=='string'||!/^[a-z0-9-]+\/[a-z0-9][a-z0-9-]*$/.test(c.id))problems.push('id must look like suite/short-name');
  else if(c.id.split('/')[0]!==suite)problems.push('id must start with '+suite+'/');
  if(!Array.isArray(c.tags)||c.tags.length<2||c.tags.some(t=>typeof t!=='string'||!tag.test(t)))
    problems.push('tags needs at least two key:value entries');
  else if(new Set(c.tags.map(t=>t.split(':')[0])).size!==c.tags.length)problems.push('tags may use each key once');
  if(typeof c.why!=='string'||c.why.trim().length<8)problems.push('why must say what a reader or integrator needs here');
  if(c.gap!==undefined&&(typeof c.gap!=='string'||c.gap.trim().length<8))problems.push('gap must describe what happens today');
  for(const key of Object.keys(c))if(!allowed.includes(key))problems.push('unknown key '+key);
  return problems;
}
