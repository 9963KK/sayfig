// Illustration primitives live in the renderer. The planning layer only chooses a
// visual grammar and row indices. Keep every coordinate local to this SVG.
const palette=['#d74328','#234da8','#ecad23','#187052','#c25970','#216e78','#744a8d','#25312b'];
export const pigment=i=>palette[i%palette.length];
const ink='#172621',paper='#faf6e9',ochre='#e8a725',vermilion='#d23921';
const f=n=>+(n.toFixed(3));
const point=(x,y)=>f(x)+' '+f(y);
const times=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
const group=(x,y,body,transform='')=>'<g transform="translate('+point(x,y)+') '+transform+'">'+body+'</g>';
const circle=(x,y,r,c,extra='')=>'<circle cx="'+f(x)+'" cy="'+f(y)+'" r="'+f(r)+'" fill="'+c+'" '+extra+'/>';
const rect=(x,y,w,h,c,extra='')=>'<rect x="'+f(x)+'" y="'+f(y)+'" width="'+f(w)+'" height="'+f(h)+'" fill="'+c+'" '+extra+'/>';
const path=(d,fill,stroke='none',width=1)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'"/>';
const line=(d,c,w=1)=>path(d,'none',c,w);
const text=(x,y,t,size,c,anchor='middle',weight=650)=>
  '<text x="'+f(x)+'" y="'+f(y)+'" font-size="'+size+'" text-anchor="'+anchor+'" font-weight="'+weight+'" fill="'+c+'">'+t+'</text>';
const mark=(i,body,selected,attr='')=>'<g data-row="'+i+'" '+(selected.has(i)?'data-selected="true" ':'')+attr+'>'+body+'</g>';
const ring=(x,y,r,color=ink)=>circle(x,y,r,'none','stroke="'+color+'" stroke-width="2.5"');
const ref=(label,i,ctx)=>Array.from(label).length<=3 ? ctx.esc(label) : String(i+1).padStart(2,'0');
const scale=xs=>Math.max(...xs.map(x=>x.value))||1;
const frame=body=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 300" aria-hidden="true">'+body+'</svg>';

function blossom(i,r) {
  const petals=12,color=pigment(i),wide=104/petals;
  const petalsAt=(k,inner)=>{
    const w=wide*(inner ? .92 : 1.08);
    const d=i%3===0?'M0 0Q-'+w+' -10 -'+f(w*.91)+' -23 Q-'+w+' -31 0 -32Q'+w+' -31 '+f(w*.91)+' -23Q'+w+' -10 0 0Z':
      i%3===1?'M0 0Q-'+w+' -21 0 -32Q'+w+' -21 0 0Z':
      'M0 0Q-'+f(w*1.3)+' -16 -'+f(w*.56)+' -30L0 -32L'+f(w*.56)+' -30Q'+f(w*1.3)+' -16 0 0Z';
    const angle=(k+(inner ? .5 : 0))*360/petals;
    return group(0,0,path(d,color)+line('M0 -6Q-1 -14 0 -27',inner?'#fffffd69':'#25190746',.62),
      'rotate('+f(angle)+')'+(inner?' scale(.72)':''));
  };
  const heart=circle(0,0,8.4,ink)+circle(0,0,4.8,ochre)+times(13,k=>
    group(0,0,circle(0,-6.3,.8,paper),'rotate('+f(k*360/13)+')'));
  return '<g class="corolla" transform="scale('+f(r/32)+')">'+
    times(petals,k=>petalsAt(k,false))+times(petals,k=>petalsAt(k,true))+heart+'</g>';
}

const nameAt=(item,i,ctx,x,y,size=24,color=ink)=>text(x,y,ref(item.label,i,ctx),f(size),color,'middle',600);

function botanical(items,{selected,ctx}) {
  const high=scale(items),n=items.length,pitch=Math.min(199,686/n);
  const maxR=Math.min(43,pitch*.435),base=247;
  const soil=line('M12 '+base+'H708',ink,2.5);
  const garden=items.map((item,i)=>{
    const v=item.value/high, x=360+pitch*(i-(n-1)/2), y=base-v*190;
    const r=maxR*Math.sqrt(v),stem=i%2?'#1d5544':'#396843';
    const sway=Math.min(11,v*16)*(i%2?-1:1);
    const stalk=line('M'+point(x,base)+'Q'+point(x+sway*2,(base+y)/2)+' '+point(x,y),stem,2.9);
    // Leaves grow between the same root and flower centre, never beyond the bud.
    const leaf=(t,dir)=>{
      const dx=x+4*sway*t*(1-t),dy=base-(base-y)*t;
      const s=Math.min((pitch*.45-dir*(dx-x))/66,((dy-y)-r)/36,.84);
      if(s<.2)return '';
      const body=path('M0 0Q13 -37 66 -33Q44 0 0 0',dir===1?'#2b654c':'#65843a')+
        line('M0 0Q27 -19 63 -32M15 -9l5 -10M26 -15l9 1M33 -19l4 -8M44 -24l8 1','#f6eece',1.45);
      return group(dx,dy,body,'scale('+f(s*dir)+' '+f(s)+')');
    };
    const leaves=leaf(.15,i%2?1:-1)+leaf(.35,i%2?-1:1)+leaf(.59,i%2?1:-1);
    const accent=selected.has(i)?ring(0,0,r+4,ink):'';
    return mark(i,stalk+leaves+group(x,y,accent+blossom(i,r))+
      nameAt(item,i,ctx,x,284),selected);
  });
  return frame(soil+garden.join(''));
}

// Split only between consecutive rows. Try both axes, retaining a balanced aspect
// ratio without reordering the underlying sequence or hardcoding a seven-day week.
export function tileRects(values,w=720,h=300) {
  const out=[];
  function split(a,b,x,y,width,height) {
    if(b-a===1){out.push({i:a,x,y,w:width,h:height});return}
    const total=values.slice(a,b).reduce((s,v)=>s+v,0);
    let sum=0,best=Infinity,cut;
    for(let k=a+1;k<b;k++) {
      sum+=values[k-1];
      const ratio=sum/total;
      for(const vertical of [width>=height,width<height]) {
        const l=vertical?width:height, other=vertical?height:width;
        const cost=Math.max(...[[ratio,k-a],[1-ratio,b-k]].map(([part,n])=>{
          const aspect=l*part/other;
          return Math.max(aspect,1/aspect)/Math.sqrt(n);
        }));
        if(cost<best){best=cost;cut={k,ratio,vertical}}
      }
    }
    const {k,ratio,vertical}=cut;
    const dx=vertical?width*ratio:0,dy=vertical?0:height*ratio;
    split(a,k,x,y,vertical?dx:width,vertical?height:dy);
    split(k,b,x+dx,y+dy,width-dx,height-dy);
  }
  if(values.length)split(0,values.length,0,0,w,h);
  return out;
}
function mosaic(items,{selected,ctx}) {
  const paints=['#284bb0','#f8ca32','#f9f3df','#d83b22','#163c30','#29644a','#eeabbb','#428794'];
  const tiles=tileRects(items.map(x=>x.value));
  const blocks=tiles.map(({i,x,y,w,h})=>{
    const fg=[1,2,6].includes(i)?ink:paper;
    const size=Math.min(28,w/3.3,h*.48);
    const label=nameAt(items[i],i,ctx,x+w/2,y+h/2+size*.34,Math.max(9,size),fg);
    const cue=selected.has(i)?rect(x+7,y+7,Math.max(w-14,0),Math.max(h-14,0),'none',
      'stroke="'+fg+'" stroke-width="3"'):'';
    return mark(i,rect(x,y,w,h,paints[i],'stroke="#18211d" stroke-width="4"')+cue+label,selected);
  });
  return frame(blocks.join('')+rect(0,0,720,300,'none','stroke="#18211d" stroke-width="8"'));
}

export function axisX(i,n) {
  const inset=n>9?28:46;
  return n<=1?360:inset+i*(720-2*inset)/(n-1);
}
function dateGuides(labels,from,ctx) {
  return labels.slice(from).map((label,i)=>{
    const x=axisX(i+from,labels.length);
    return '<g data-date="'+(i+from)+'">'+
      '<path d="M'+f(x)+' 45V249" stroke="#a9b7aa" stroke-dasharray="2 6" stroke-width="1.3"/>'+
      line('M'+point(x-5,249)+'h10','#88978a',1.6)+text(x,284,ref(label,i+from,ctx),labels.length>9?17:22,'#54635a')+'</g>';
  }).join('');
}
export function emptyTimeline(labels,ctx){
  return frame(rect(0,0,720,300,'#f6f1df')+dateGuides(labels,0,ctx));
}
function landscape(items,{selected,ctx,dates}) {
  const n=items.length,hi=Math.max(...items.map(x=>x.value)),lo=Math.min(...items.map(x=>x.value));
  const range=Math.max(hi-lo,hi*.08);
  const count=dates?.length??n,inset=count===1?0:axisX(0,count);
  const peaks=items.map(({value},i)=>[axisX(i,count),
    range?137-((value-lo)-(hi-lo)/2)/range*148:137]);
  const curve=peaks.map(([x,y],i)=>{
    if(!i)return 'M'+point(x,y);
    const prev=peaks[i-1],mid=(x+prev[0])/2;
    return ' C'+point(mid,prev[1])+' '+point(mid,y)+' '+point(x,y);
  }).join('');
  const edge=count>n?(axisX(n-1,count)+axisX(n,count))/2:722;
  const body='M-2 530V'+f(peaks[0][1]+10)+'L'+curve.slice(1)+' L'+f(edge)+' '+f(peaks[n-1][1]+10)+'V530Z';
  // Every ink wash follows the same series. No invented peaks in a second range.
  const wash=(offset,scale,ink)=>group(0,offset,path(body,ink),'scale(1 '+scale+')');
  const peak=selected.size===1?peaks[[...selected][0]]:null;
  const sun=peak?circle(peak[0],peak[1]-37,21,vermilion,'class="sun"'):'';
  let art=wash(-10,.86,'#dee0c8')+wash(-7,.94,'#b7cbb7')+sun+
    path(body,'#56897e')+line(curve,'#153f38',3)+
    times(8,k=>group(0,7+k*5+k*k*.53,line(curve,'#183f3b4d',1.2)))+
    wash(99,.69,'#346a5f')+wash(159,.41,'#1c5047')+wash(216,.203,'#123a37');
  if(count>n)art+=dateGuides(dates,n,ctx);
  if(count===n&&(!peak||peak[0]>185))art+=line('M65 43q10 -5 17 2q5 -9 16 -9m4 29q6 -2 11 2q4 -7 12 -8m1 -20q6 -3 12 1q4 -7 10 -7','#2c4741',1.7);
  peaks.forEach(([x,y],i)=>{
    const picked=selected.has(i);
    const size=Math.min(24,(720-2*inset)/Math.max(1,count-1)/Math.min(3.4,Array.from(items[i].label).length+.22));
    art+=mark(i,line('M'+point(x,y+6)+'V254','#faf6e96e',1.35)+
      circle(x,y,picked?10:7,paper)+circle(x,y,picked?7:4,picked?vermilion:ink)+
      (picked?ring(x,y,13,vermilion):'')+circle(x,y,20,'transparent')+
      nameAt(items[i],i,ctx,x,284,size,paper),selected);
  });
  return frame(art);
}

// Keep one unit across the whole plate, including the fractional outer bands.
export function ringStep(high) {
  const base=10**Math.floor(Math.log10(high/6));
  for(const k of [1,1.25,1.5,2,2.5,3,4,5,6,8,10]){
    const step=Number((base*k).toPrecision(12));
    if(step>0 && step>=high/6 && Number.isFinite(step))return step;
  }
  return high;
}
function rhythm(items,{selected,ctx,encoding}) {
  const count=items.length,high=scale(items),twice=count>4,top=twice?Math.ceil(count/2):count;
  const radius=Math.min(twice?53:113,317/top),share=encoding==='angle';
  const step=share?items.reduce((s,x)=>s+x.value,0):ringStep(high);
  const layers=share?1:Math.min(6,Math.ceil(high/step));
  const gap=(share ? .58 : .92)*radius/layers;
  const disks=items.map((item,i)=>{
    const lower=i>=top,n=lower?count-top:top,j=lower?i-top:i;
    const pitch=Math.min(twice?174:265,680/n);
    const x=360+(j-(n-1)/2)*pitch, y=twice?lower?211:61:130;
    const arc=(r,len,c)=>circle(0,0,r,'none','pathLength="100" stroke-dasharray="'+f(len*100)+
      ' 100" stroke-width="'+f(gap*.89)+'" stroke="'+c+'" transform="rotate(-90)"');
    const bands=times(layers,k=>{
      const r=radius-gap*(layers-k-.5),part=Math.min(1,Math.max(0,item.value/step-k));
      const color=share?pigment(i):[ink,'#e8a72a','#1b4faf','#e43f26','#187257','#bd395c'][k];
      return (share?arc(r,1,'#e6dcc1'):'')+(part>0?arc(r,part,color):'');
    });
    const accent=selected.has(i)?ring(0,0,radius+4.5):'';
    return mark(i,group(x,y,bands+accent)+nameAt(item,i,ctx,x,twice?lower?294:144:284),selected);
  });
  return frame(disks.join(''));
}

// Warp threads are decorative. The two ends of each strip are always its
// true zero and its data point. Never extend a tiny strip to fit the texture.
export function wovenScale(values) {
  const hi=Math.max(...values,0),lo=Math.min(...values,0);
  const m=Math.max(hi,-lo)||1,span=hi/m-lo/m || 1;
  const y=v=>246-225*((v/m-lo/m)/span);
  return {base:y(0),ys:values.map(y)};
}
function weave(items,{selected,ctx}) {
  const n=items.length,pitch=Math.min(157,688/n),w=pitch*.76;
  const {base,ys}=wovenScale(items.map(x=>x.value));
  const background=line(times(141,j=>'M'+(10+j*5)+' 11V254'),'#e6dac2',.72);
  let bands='';
  items.forEach(({value},i)=>{
    const x=360+pitch*(i-(n-1)/2),l=x-w/2,y=ys[i],dy=y-base;
    const h=Math.abs(dy),t=Math.min(y,base);
    const c=value<0?'#b64625':'#154e50';
    const accent=value<0?'#ffd186':'#ddac42';
    let cloth=rect(l,t,w,h,c);
    const pitchX=w/12;
    if(h>2) {
      const row=Math.max(pitchX,5),thread=Math.min(2.4,row*.3);
      const weft=(start,count)=>times(count,k=>{
        const cy=base+Math.sign(dy)*row*(k+.5+start);
        return 'M'+point(l,cy)+'h'+f(w);
      });
      cloth+=line(weft(0,Math.floor(h/row)),'#f6e8c842',thread);
      // Alternate the weft on mirrored diagonals to form a stepped diamond.
      for(const tone of [0,1]) {
        const stitches=times(Math.floor(h/row),k=>{
          const cy=base+Math.sign(dy)*row*(k+.5);
          return times(12,j=>{
            const phase=(Math.min(j,11-j)+k)%8;
            if(tone?phase!==1:phase!==6&&phase!==7)return '';
            return 'M'+point(l+j*pitchX,cy)+'h'+f(pitchX);
          });
        });
        if(stitches)cloth+=line(stitches,tone?'#f9efc7':accent,row*.88);
      }
      cloth+=line(times(23,j=>'M'+point(l+(j+1)*pitchX/2,t)+'v'+f(h)),'#fcf1da5e',.88);
    }
    const end=line('M'+point(l,y)+'h'+f(w),ink,value===0?3:1.4);
    const cue=selected.has(i)?circle(x,y,9,paper)+circle(x,y,5.5,ink):'';
    const size=Math.min(24,pitch/Math.min(3.4,Array.from(items[i].label).length+.22));
    bands+=mark(i,cloth+end+cue+nameAt(items[i],i,ctx,x,286,size),selected);
  });
  return frame(background+bands+line('M5 '+f(base)+'H715',ink,2.3));
}

export function trackScale(values,encoding) {
  const hi=Math.max(...values),lo=Math.min(...values);
  if(encoding==='angle'||encoding==='share'){
    const sum=values.reduce((s,x)=>s+x,0);
    return {base:0,points:values.map(v=>v/sum)};
  }
  if(encoding==='position'&&hi>lo)return {base:0,points:values.map(v=>(v-lo)/(hi-lo))};
  const {base,ys}=wovenScale(values);
  return {base:(246-base)/225,points:ys.map(y=>(246-y)/225)};
}
function swiss(items,{selected,ctx,encoding,share,showValues=true}) {
  const step=270/items.length,dots=encoding==='position';
  const {base,points}=trackScale(items.map(x=>x.value),share?'share':encoding);
  const left=107,width=showValues?443:578,zero=left+base*width;
  const rows=items.map((item,i)=>{
    const chosen=selected.has(i),c=chosen?vermilion:ink,end=left+points[i]*width;
    const cy=15+step*(i+.5),h=Math.min(39,step*.59);
    const label=ctx.fmt(item.value);
    const digits=Math.min(33,step*.77,202/Math.max(1,label.length));
    const track=dots?line('M'+point(left,cy)+'h'+width,'#c0b8a8',2):
      share?rect(left,cy-h/2,width,h,'#e1ded4'):'';
    const glyph=dots?circle(end,cy,Math.min(h*.47,16),c):
      rect(Math.min(zero,end),cy-h/2,Math.abs(zero-end),h,c);
    const number=showValues?text(705,cy+digits*.34,label,f(digits),c,'end',750):'';
    return mark(i,nameAt(item,i,ctx,52,cy+9,27,chosen?vermilion:ink)+track+glyph+number,selected);
  });
  return frame(line('M7 5H713M7 295H713',ink,4)+
    (!dots?line('M'+f(zero)+' 11V289',ink,1.65):'')+rows.join(''));
}

const painters={botanic:botanical,abstract:mosaic,shanshui:landscape,rhythm,swiss,weave};
export function paintArt(id,items,options) {
  return painters[id](items,options);
}
export function sampleArt(id) {
  const values=id==='weave'?[8,-4,10,5,-3,9]:[6,9,4,10,5];
  return paintArt(id,values.map((value,i)=>({value,label:String(i+1)})),
    {ctx:{fmt:String,esc:String},selected:new Set()});
}
