// Build a tarball and test as an independent consumer. No workspace links,
// external registry, demo server or API key are needed after npm ci.
import {execFileSync,spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync} from 'node:fs';
import {copyFile,mkdtemp,mkdir,readFile,realpath,rm,writeFile} from 'node:fs/promises';
import {homedir,tmpdir} from 'node:os';
import {dirname,join,relative,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const {values:options}=parseArgs({options:{'node-only':{type:'boolean'},readability:{type:'boolean'},output:{type:'string'}}});
if(options.readability&&options['node-only'])throw Error('The reading check needs a browser. Remove --node-only.');
const root=fileURLToPath(new URL('../',import.meta.url));
const npm=process.env.npm_execpath;
const inside=(dir,base)=>{const rel=relative(base,dir);return !rel.startsWith('..'+sep)&&rel!=='..'&&!rel.includes(':')};
const temp=await realpath(tmpdir());
const work=await mkdtemp(join(inside(temp,root)?dirname(root):temp,'sayfig-consumer-'));
const app=join(work,'client');
const env={...process.env,NODE_PATH:''};
// May be a plain source archive. Never include paths, remotes or file names.
function revision(){
  const git=(...args)=>spawnSync('git',args,{cwd:root,encoding:'utf8'});
  if(!existsSync(join(root,'.git')))return null;
  const sha=git('rev-parse','HEAD'),changes=git('status','--porcelain');
  if(sha.status!==0||changes.status!==0)return null;
  return {commit:sha.stdout.trim(),dirty:Boolean(changes.stdout.trim())};
}
function run(bin,args,cwd=app){
  try{
    return execFileSync(bin,args,{cwd,encoding:'utf8',env,stdio:['ignore','pipe','inherit'],maxBuffer:4*1024*1024});
  }catch(error){
    if(error.stdout)console.error(error.stdout);
    throw error;
  }
}
function packageManager(args,cwd){
  return npm?run(process.execPath,[npm,...args],cwd):run('npm',args,cwd);
}

async function browserCheck(script,standalone){
  const {chromium}=await import('playwright-core');
  const bin=process.env.CHROME_PATH||['/snap/bin/chromium','/usr/bin/chromium','/usr/bin/google-chrome'].find(existsSync);
  const snap=join(homedir(),'snap/chromium/common');
  const browser=await chromium.launch({executablePath:bin,timeout:90000,args:['--disable-dev-shm-usage'],
    ...(bin?.startsWith('/snap/')&&existsSync(snap)?{downloadsPath:snap}:{})});
  try{
    const context=await browser.newContext({viewport:{width:360,height:790},locale:'zh-CN',reducedMotion:'reduce'});
    const errors=[];
    await context.route('**/*',route=>{errors.push(route.request().url());return route.abort()});
    // Registering one entry must not mask a broken import of the other.
    async function exercise(content){
      const page=await context.newPage();
      page.on('pageerror',e=>errors.push(e.message));
      await page.setContent('<!doctype html><meta charset="utf-8"><article></article>');
      await page.addScriptTag({content});
      const result=await page.evaluate(()=>Consumer.exercise());
      await page.close();
      return result;
    }
    const element=await exercise(standalone);
    const {png,...result}=await exercise(script);
    assert.deepEqual(errors,[]);
    const images={};
    for(const [form,encoded] of Object.entries(png)){
      const bytes=Buffer.from(encoded,'base64');
      assert.equal(bytes.toString('hex',0,8),'89504e470d0a1a0a');
      assert.equal(bytes.readUInt32BE(16),820);
      assert.ok(bytes.readUInt32BE(20)>180);
      images[form]={width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20),bytes:bytes.length};
      await writeFile(join(work,form+'.png'),bytes);
    }
    assert.deepEqual(Object.keys(images).sort(),['clippings','clippings-corrected','nest','register','register-corrected','seals','spread','stems','weave']);
    assert.equal(new Set(Object.values(png)).size,9);
    return {...result,element,images};
  }finally{await browser.close()}
}
try{
  const source=revision();
  let readability=null;
  if(options.readability){
    console.error('Checking the masked drawings for each reading task…');
    readability=JSON.parse(run(process.execPath,['examples/check-readability.mjs'],root));
    assert.deepEqual(readability.issues,[]);
    assert.deepEqual(readability.errors,[]);
    assert.ok(Object.values(readability.counts).length>0);
    assert.ok(Object.values(readability.counts).every(n=>n>0));
  }
  console.error('Packing the library and installing it with an empty cache…');
  const [pkg]=JSON.parse(packageManager(['pack','--json','--pack-destination',work],root));
  const tar=join(work,pkg.filename);
  const sha256=createHash('sha256').update(await readFile(tar)).digest('hex');
  assert.equal(pkg.name,'sayfig');
  const packageFiles=pkg.files.map(file=>file.path);
  for(const file of packageFiles){
    assert.match(file,/^(?:package\.json|[^/]+\.md|docs\/[^/]+\.md|brand\/(?:README\.md|assets\/cover\.svg)|dist\/.+(?:\.m?js|\.d\.m?ts))$/u);
    // Catch stale build artifacts even when dist was populated by an older checkout.
    if(!file.startsWith('dist/')||file==='dist/sayfig-chat.global.js')continue;
    const src=file.slice(5).replace(/(?:\.d\.mts|\.mjs)$/,'.mjs').replace(/(?:\.d\.ts|\.js)$/,'.ts');
    assert.ok(existsSync(join(root,'src',src)),file+' has no matching source');
  }
  await mkdir(app);
  await writeFile(join(app,'package.json'),'{"name":"sayfig-consumer","private":true,"type":"module"}');
  packageManager(['install','--ignore-scripts','--offline','--no-audit','--no-fund','--cache',join(work,'cache'),tar],app);
  const installed=join(app,'node_modules','sayfig');
  assert.equal(await realpath(installed),installed);
  const manifest=JSON.parse(await readFile(join(installed,'package.json'),'utf8'));
  assert.equal(manifest.version,pkg.version);
  assert.deepEqual(Object.keys(manifest.dependencies??{}),[]);
  const clients=['client.ts','element.ts'];
  for(const path of ['entry.mjs',...clients])await copyFile(join(root,'tests/consumer',path),join(app,path));
  run(process.execPath,['entry.mjs']);
  const checks={};
  console.error('Running consumer cases and checking the exported types…');
  for(const [key,file] of Object.entries({regression:'check-rates.mjs',scope:'check-rate-scope.mjs',
      evidence:'check-rate-evidence.mjs',sources:'check-sources.mjs',sourceScope:'check-source-scope.mjs',
      groups:'check-groups.mjs',groupScope:'check-group-scope.mjs',groupRelations:'check-group-relations.mjs',
      groupPairs:'check-group-pairs.mjs'})){
    await copyFile(join(root,'examples',file),join(app,file));
    checks[key]=JSON.parse(run(process.execPath,[file]));
    assert.deepEqual(checks[key].failed,[]);
  }
  run(process.execPath,[join(root,'node_modules/typescript/bin/tsc'),'--strict','--noEmit','--module','NodeNext',
    '--target','ES2022','--lib','ES2022,DOM,DOM.Iterable',...clients]);
  const bundle=await build({absWorkingDir:app,entryPoints:clients,outdir:'out',platform:'browser',target:'es2022',
    bundle:true,minify:true,format:'iife',globalName:'Consumer',write:false,metafile:true});
  for(const file of Object.keys(bundle.metafile.inputs))
    assert.ok(clients.includes(file)||file.startsWith('node_modules/sayfig/dist/'),'Unexpected import '+file);
  const output=name=>bundle.outputFiles.find(file=>file.path===join(app,'out',name));
  const {contents,text}=output('client.js'),element=output('element.js');
  if(!options['node-only'])console.error('Checking streaming, PNG exports and the geometry of three comparisons…');
  const browser=options['node-only']?null:await browserCheck(text,element.text);
  const geometry=file=>options['node-only']?null:JSON.parse(run(process.execPath,[
    join(root,'examples',file),join(installed,'dist/sayfig-chat.global.js')]));
  const layout=geometry('check-rate-layout.mjs'),sourceLayout=geometry('check-source-layout.mjs'),
    groupLayout=geometry('check-group-layout.mjs');
  const report={version:pkg.version,source,readability,filename:pkg.filename,sha256,bytes:pkg.size,unpacked:pkg.unpackedSize,files:packageFiles.length,
    node:process.version,typescript:'strict',clientGzipBytes:gzipSync(contents).length,
    elementGzipBytes:gzipSync(element.contents).length,...checks,browser,layout,sourceLayout,groupLayout};
  const json=JSON.stringify(report,null,2)+'\n';
  if(options.output){
    const out=resolve(options.output);
    await mkdir(out); // Never replace an earlier verification.
    for(const file of [pkg.filename,...Object.keys(browser?.images??{}).map(name=>name+'.png')])
      await copyFile(join(work,file),join(out,file));
    await writeFile(join(out,'verification.json'),json);
  }
  console.log(json);
}finally{
  await rm(work,{recursive:true,force:true});
}
