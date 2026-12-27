// Reads every suite of one tier: evals/cases/<suite>/*.jsonl or evals/live/<suite>/*.jsonl.
import {readdir,readFile} from 'node:fs/promises';

const here=new URL('../',import.meta.url);

export async function load(tier){
  const base=new URL(tier+'/',here),cases=[],problems=[];
  const suites=(await readdir(base,{withFileTypes:true}).catch(()=>[])).filter(d=>d.isDirectory()).map(d=>d.name).sort();
  for(const suite of suites){
    for(const file of (await readdir(new URL(suite+'/',base))).filter(f=>f.endsWith('.jsonl')).sort()){
      const lines=(await readFile(new URL(suite+'/'+file,base),'utf8')).split('\n');
      lines.forEach((line,i)=>{
        if(!line.trim())return;
        const where=tier+'/'+suite+'/'+file+':'+(i+1);
        try{cases.push({suite,where,case:JSON.parse(line)})}
        catch(e){problems.push({suite,text:where+' is not valid JSON: '+e.message})}
      });
    }
  }
  return {cases,problems};
}
