// Transfer only the tarball already installed by check:package to publication.
// No rebuild, repack, or credential access is needed after this gate.
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {copyFile,readFile,stat,appendFile} from 'node:fs/promises';
import {join} from 'node:path';

const [verified,out]=process.argv.slice(2);
if(!verified||!out)throw Error('Usage: node scripts/release-artifact.mjs VERIFIED OUTPUT');
const pkg=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8'));
const lock=JSON.parse(await readFile(new URL('../package-lock.json',import.meta.url),'utf8'));
if(pkg.name!=='sayfig'||lock.name!==pkg.name||lock.version!==pkg.version||lock.packages?.['']?.version!==pkg.version)throw Error('Package manifest and lock version do not match');
const report=JSON.parse(await readFile(join(verified,'verification.json'),'utf8'));
const head=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const changes=execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim();
if(report.source?.commit!==head||report.source?.dirty!==false||changes)throw Error('Verification must use this clean commit');
if(process.env.GITHUB_SHA&&head!==process.env.GITHUB_SHA)throw Error('Verification commit is not the workflow commit');
if(process.env.GITHUB_REF_TYPE==='tag'&&process.env.GITHUB_REF_NAME!=='v'+pkg.version)throw Error('Tag does not match package version');
const expectedName=`sayfig-${pkg.version}.tgz`;
if(report.version!==pkg.version||report.filename!==expectedName)throw Error('Verified filename/version mismatch');
// Full consumer and reading checks are required, not --node-only.
if(!report.browser||!report.layout||!report.sourceLayout||!report.groupLayout||!report.readability||report.typescript!=='strict')throw Error('Incomplete release verification');
const archive=join(verified,expectedName);
const digest=createHash('sha256').update(await readFile(archive)).digest('hex');
if(digest!==report.sha256||(await stat(archive)).size!==report.bytes)throw Error('Verified archive digest or size changed');
await copyFile(archive,join(out,'candidate.tgz'));
await copyFile(join(verified,'verification.json'),join(out,'verification.json'));
// Prereleases must never update the stable npm distribution tag. Export the
// decision from the same unprivileged gate that checked the manifest and tag.
const npmTag=pkg.version.includes('-')?'next':'latest';
if(process.env.GITHUB_OUTPUT)await appendFile(process.env.GITHUB_OUTPUT,`sha256=${digest}\nnpm-tag=${npmTag}\n`);
console.log(`Verified ${expectedName}: ${digest}`);
