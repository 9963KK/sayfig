import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,copyFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync,spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';

const root=fileURLToPath(new URL('../',import.meta.url));
const run=(args,cwd,env={})=>spawnSync(process.execPath,args,{cwd,env:{PATH:process.env.PATH,...env},encoding:'utf8'});
const git=(cwd,...args)=>execFileSync('git',args,{cwd,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();

test('release notes reject a different version',()=>{
  const result=run(['scripts/release-notes.mjs','v999.0.0'],root);
  assert.notEqual(result.status,0);
  assert.match(result.stderr,/Tag .* does not match package version/);
});

test('the publication gate accepts only the verified archive from this clean commit',async()=>{
  const temp=await mkdtemp(join(tmpdir(),'sayfig-release-'));
  try{
    const repo=join(temp,'repo'),verified=join(temp,'verified'),out=join(temp,'out');
    await mkdir(repo);await mkdir(verified);await mkdir(out);await mkdir(join(repo,'scripts'));
    for(const path of ['package.json','package-lock.json','scripts/release-artifact.mjs'])await copyFile(join(root,path),join(repo,path));
    git(repo,'init','-q');git(repo,'add','.');
    git(repo,'-c','user.name=Test','-c','user.email=test@example.invalid','commit','-qm','fixture');
    const commit=git(repo,'rev-parse','HEAD');
    const pkg=JSON.parse(await readFile(join(repo,'package.json'),'utf8'));
    const filename=`sayfig-${pkg.version}.tgz`,bytes=Buffer.from('fixture only');
    await writeFile(join(verified,filename),bytes);
    const report={version:pkg.version,filename,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),source:{commit,dirty:false},browser:{},layout:{},sourceLayout:{},groupLayout:{},readability:{},typescript:'strict'};
    const runGate=async value=>{
      await writeFile(join(verified,'verification.json'),JSON.stringify(value));
      return run(['scripts/release-artifact.mjs',verified,out],repo,{GITHUB_SHA:commit,GITHUB_REF_TYPE:'tag',GITHUB_REF_NAME:'v'+pkg.version});
    };
    const valid=await runGate(report);assert.equal(valid.status,0,valid.stderr);
    assert.deepEqual(await readFile(join(out,'candidate.tgz')),bytes);
    for(const [patch,error] of [
      [{sha256:'0'.repeat(64)},/digest or size changed/],
      [{filename:'another.tgz'},/filename\/version mismatch/],
      [{source:{commit:'0'.repeat(40),dirty:false}},/clean commit/],
      [{source:{commit,dirty:true}},/clean commit/],
      [{browser:null},/Incomplete release verification/],
    ]){
      const result=await runGate({...report,...patch});assert.notEqual(result.status,0);assert.match(result.stderr,error);
    }
    await writeFile(join(repo,'dirty.txt'),'modified source');
    const dirty=await runGate(report);assert.notEqual(dirty.status,0);assert.match(dirty.stderr,/clean commit/);
  }finally{await rm(temp,{recursive:true,force:true})}
});
