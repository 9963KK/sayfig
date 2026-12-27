// Prints the changelog section for one tag as GitHub release notes.
// node scripts/release-notes.mjs v0.5.0-rc.4
import {readFile} from 'node:fs/promises';

const read=name=>readFile(new URL('../'+name,import.meta.url),'utf8');
const tag=process.argv[2]??'';
const pkg=JSON.parse(await read('package.json'));
const lock=JSON.parse(await read('package-lock.json'));
if(pkg.name!=='sayfig'||lock.name!==pkg.name||lock.version!==pkg.version||lock.packages?.['']?.version!==pkg.version)throw Error('Package manifest and lock version do not match');
if(!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/.test(pkg.version))throw Error('Invalid release version');
// A tag that names another version would publish the wrong tarball under it.
if(tag!=='v'+pkg.version)throw Error('Tag '+(tag||'(none)')+' does not match package version '+pkg.version);
const section=(await read('CHANGELOG.md')).split(/^## /m).slice(1)
  .find(text=>text.split(/\s/,1)[0]===pkg.version);
const body=section?.slice(section.indexOf('\n')).trim();
if(!body)throw Error('CHANGELOG.md has no section for '+pkg.version);
const repo=pkg.repository.url.replace(/^git\+/,'').replace(/\.git$/,'');
// Relative links would resolve against the release page, not the repository.
const notes=body.replace(/\]\((?!https?:|#|mailto:)([^)\s]+)\)/g,(_,path)=>']('+repo+'/blob/'+tag+'/'+path+')');
console.log(notes+'\n\n**安装**　`npm install '+repo+'/releases/download/'+tag+'/sayfig-'+pkg.version+'.tgz`');
