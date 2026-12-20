import {artIds} from '../../dist/index.js';

function shuffle(values,random){
  const a=values.slice();
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}

/** Same seven magnitudes in each trial. Only the order and art direction vary. */
export function rounds(random=Math.random,task='highest'){
  const styles=shuffle([...artIds,'original'],random);
  const sorted=[38,55,72,89,103,125,158];
  const rise=task==='rise';
  const positions=rise?[1,2,3,4,5,6]:[0,1,2,3,4,5,6];
  const targets=shuffle(positions,random);
  if(rise)targets.splice(Math.floor(random()*7),0,shuffle(positions,random)[0]);
  const seen=new Set();
  return styles.map((style,i)=>{
    const correct=targets[i];
    let values;
    // Place the known answer first. Reject competing gains and small margins.
    for(let attempt=0;attempt<100;attempt++){
      values=shuffle(rise?[55,72,89,103,158]:sorted.slice(0,-1),random);
      if(rise){
        values.splice(correct-1,0,38,125);
        if(values.some((x,j)=>j>0&&j!==correct&&x-values[j-1]>65))continue;
      }else values.splice(correct,0,158);
      if(!seen.has(values.join()))break;
    }
    if(rise&&values.some((x,j)=>j>0&&j!==correct&&x-values[j-1]>65)){
      // Works for constant test seeds as well.
      values=[158,103,89,72,55];
      values.splice(correct-1,0,38,125);
      if(correct===1)values=[38,125,158,103,89,72,55];
    }
    seen.add(values.join());
    return {style,values,correct};
  });
}
