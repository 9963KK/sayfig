import type { SceneKind, WordMark } from './reading-scenes.js';

// Original two-dimensional paper cuts. Every fact-bearing mark is paired
// with its text in the figure, including on narrow screens and PNG exports.
const ink='#172d39',paper='#fffae9',gold='#ffbd28';
const paints=['#19599e','#c8482a','#126754','#76305b','#603f9a','#905013'];
const tints=['#acd9fc','#ffc698','#a8dfc2','#e9b2c0','#c9b8ed','#f4cc92'];
export const paint=(i:number)=>paints[i%paints.length];
const tint=(i:number)=>tints[i%tints.length];
const list=(n:number,fn:(i:number)=>string)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const svg=(w:number,h:number,content:string)=>`<svg viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">${content}</svg>`;
const disk=(x:number,y:number,r:number,c:string)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const d=(path:string,c:string)=>`<path d="${path}" fill="${c}"/>`;
const f=(n:number)=>Math.round(n*100)/100;
function rosette(x:number,y:number,size:number,n:number,c:string,face=gold){
  return `<g transform="translate(${x} ${y}) scale(${size/30})">${list(n,i=>
    `<ellipse cy="-15" ry="15" rx="${n>9?6:9}" transform="rotate(${i*360/n})" fill="${c}"/>`)}${disk(0,0,9,face)}${disk(0,0,4,ink)}</g>`;
}

function activity(name:string,index:number){
  const c=paint(index);
  if(/书|读物|绘本/.test(name))return list(4,i=>`<g transform="translate(${12+[2,0,-4,5][i]} ${73-17*i}) rotate(${[0,-5,4,-2][i]} 37 8)">
    ${d('M0 0h72v16H0z',i%2?ink:c)}${d('M7 3h62v10H7z',paper)}${d('M9 7h52v1H9z','#dfd6bf')}${i===2?d('M19 5h10v25l-5-6-5 6z',gold):''}</g>`);
  if(/版画|印刷|画室|拓印|印章|美术|绘画/.test(name))return `<g transform="rotate(-8 50 50)">
    ${d('M13 32H84V93H13z',c)}${d('M18 37H79V88H18z',paper)}${rosette(48,62,25,7,c)}
    <g transform="rotate(25 50 28)">${d('M16 18H86V38H16zM46 1H56V20H46z',ink)}${d('M21 22H81V42H21z',c)}${d('M26 25H78V29H26z',tint(index))}</g></g>`;
  if(/诗|朗读|朗诵|演讲|音乐|演唱|合唱|访谈|对谈|分享|讲座/.test(name))
    return `<g transform="rotate(12 50 52)"><rect x="29" y="6" width="42" height="58" rx="21" fill="${c}"/>
    ${list(5,i=>d('M36 '+(21+i*7)+'h28v3H36z',paper))}
    ${d('M18 37H24V44A26 26 0 0 0 76 44V37H82V44A32 32 0 0 1 53 76V88H69V94H31V88H47V76A32 32 0 0 1 18 44Z',ink)}</g>`;
  if(/花|植物|园艺/.test(name))return d('M46 87V12H50V87ZM48 72Q18 72 11 45Q42 45 48 72M48 83Q52 53 84 54Q75 83 48 83','#176c55')+rosette(47,29,28,9,c);
  if(/电影|影片|放映|摄影|拍照/.test(name))return d('M5 28H95V86H5ZM26 17H64V32H26Z',c)+disk(50,56,24,paper)+disk(50,56,18,ink)+disk(44,48,5,tint(index))+disk(84,38,4,gold);
  return [rosette(50,51,45,12,c)+d('M35 72H65V79H35z',ink),
    d('M8 12H50A42 42 0 0 1 92 54H50A42 42 0 0 1 8 12M8 54H50A38 38 0 0 1 88 92H46A38 38 0 0 1 8 54',c)+disk(72,26,15,gold),
    d('M5 86L50 11L95 86Z',c)+disk(50,61,17,gold)][index%3];
}

export function eventMark(name:string,index:number,cancel=false){
  const cut=cancel?`<path d="M9 93L90 8" stroke="${paper}" stroke-width="12"/><path d="M9 93L90 8" stroke="${ink}" stroke-width="5"/>`:'';
  return svg(100,100,activity(name,index)+cut);
}

// Portraits identify the order of distinct speakers. They make no inference
// about appearance, occupation, status, gender or approval from the quote.
export function profile(index:number){
  const c=paint(index),t=tint(index),side=index%2?1:-1;
  const silhouette=[
    'M88 29Q104 40 96 70L83 79L75 55Q61 53 49 39L20 42Q19 18 39 19Q47 -1 61 12Q81 4 88 29',
    'M24 39Q34 8 66 11Q96 12 96 52V82L75 72L67 43L50 44L40 38Z',
    'M21 34Q28 15 53 14Q81 7 94 35Q106 64 87 78L69 66L57 35Q48 43 21 34',
    'M16 46Q18 9 59 9Q101 9 100 46H69L51 34L49 46Z'
  ][index%4];
  const face=d('M26 49Q25 19 58 18Q86 20 84 53L80 76V94H47V83Q26 82 27 64L16 60L26 49Z',t)+
    (index%4===2?disk(96,24,17,c):'')+d(silhouette,ink)+disk(71,57,7,t)+disk(37,53,2.5,ink)+
    `<path d="M28 70q6 2 10 -1" stroke="${ink}" fill="none" stroke-width="1.8"/>`+
    (index%2?`<path d="M27 49H49Q48 67 32 60Q27 58 27 49M49 49L71 52" fill="none" stroke="${ink}" stroke-width="2.6"/>`:disk(71,65,4,c))+
    (index%4===1?d('M11 30H89V36H11Z',c):'');
  const shirt=d('M8 120Q18 91 46 86L64 95L80 86Q102 91 115 120Z',c)+d('M46 86L64 95L80 86L63 109Z',paper);
  return svg(120,120,`<g transform="translate(${side<0?120:0} 0) scale(${side} 1)">${index%2?d('M4 5H116V120H4Z',t+'66'):disk(60,62,58,t+'66')}${face}${shirt}</g>`);
}

// All fans have the same radius and the same angle per counted character.
export function paperFan(n:number,step:number,warm:boolean){
  const point=(r:number,a:number)=>[f(103+r*Math.sin(a*Math.PI/180)),f(104-r*Math.cos(a*Math.PI/180))].join(' ');
  const end=n*step/2;
  const segment=(a:number,b:number,inner:number,outer:number)=>
    'M'+point(inner,a)+' L'+point(outer,a)+' A'+outer+' '+outer+' 0 0 1 '+point(outer,b)+' L'+point(inner,b)+' A'+inner+' '+inner+' 0 0 0 '+point(inner,a)+'Z';
  const leaves=list(n,i=>{
    const a=i*step-end,b=a+step;
    return `<g data-leaf="">${d(segment(a,b,24,96),i%2?tint(warm?1:0):paint(warm?1:0))}
      ${d(segment(a,b,82,86),paper)}${d(segment(a,b,38,41),ink)}</g>`;
  });
  const ribs=list(n+1,i=>`<path d="M103 104L${point(96,i*step-end)}" stroke="${ink}" stroke-width="0.85"/>`);
  return svg(206,116,leaves+ribs+disk(103,104,7,ink)+disk(103,104,3,gold));
}

function leaf(x:number,y:number,a:number,c:string){
  return `<g transform="translate(${x} ${y}) rotate(${a})">${d('M0 0 Q-2 -23 12 -25Q17 -9 0 0',c)}</g>`;
}

function sprig(x:number,y:number,scale:number){
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path d="M0 58Q-12 31 0 1" stroke="${ink}" fill="none" stroke-width="2"/>
    ${leaf(-5,39,-90,ink)}${leaf(-5,46,20,'#16624a')}${rosette(0,0,28,12,'#fe582f')}</g>`;
}

const glow=(x:number,y:number,scale:number)=>`<g transform="translate(${x} ${y}) scale(${scale})">
  ${d('M-20 -21H20V20H-20Z',gold)}${d('M-20 -21H20L-20 2Z','#ffe674')}${d('M-2 -21H2V20H-2ZM-20 -4H20V0H-20Z',ink)}</g>`;

function ribbon(x:number,y:number,scale:number){
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    ${d('M-41 -6Q-25 -20 0 -7T41 -10L35 0L42 4Q24 18 0 5T-39 7L-33 0Z','#da4321')}
    ${d('M-41 -6Q-25 -20 0 -7L-7 2Q-24 -9 -39 7L-33 0Z','#ff773c')}</g>`;
}

function wordMark(mark:WordMark,x:number,y:number,scale:number){
  const symbol=mark==='window'?glow(x,y,scale):mark==='ribbon'?ribbon(x,y,scale*.78):sprig(x,y,scale*.82);
  return `<g data-word-mark="${mark}">${symbol}</g>`;
}

const block=(c:string)=>d('M0 0H180V134H0Z',c);
const blue='#285b80',night='#213e53',mint='#b6d8c7',aqua='#588983',sky='#b9ddf3';
const hillside=()=>d('M0 63Q71 21 180 67V134H0Z',blue)+d('M0 134V103Q92 69 180 70V134Z',night);

function steps(x:number,y:number,a:number,left:boolean){
  return `<g transform="translate(${x} ${y}) rotate(${a}) scale(${left?-1:1} 1)">
    ${d('M-9 -7C-12 -25 9 -23 9 -10Q10 -4 5 4L-6 4Z M-6 8H5Q7 20 -1 20Q-8 20 -6 8Z',ink)}
    <path d="M-7 -12L-2 -8L7 -13M-7 -6L-2 -2L6 -7" fill="none" stroke="#88b2bc" stroke-width="1.3"/></g>`;
}

// The scene is keyed to a quoted word. The red flower, ribbon or gold
// window is independent of that scene and *only* marks an exact match.
export function echoPanel(kind:SceneKind,mark:WordMark,hit:boolean){
  const token=(x:number,y:number,scale=1)=>hit?wordMark(mark,x,y,scale):'';
  const panel=(content:string)=>svg(180,134,`<g data-scene="${kind}">${content}</g>`);
  switch(kind){
    case 'rain':
      return panel(block('#acdaff')+d('M0 0H180V16L0 61Z',blue)+
        list(4,j=>`<g transform="translate(${[39,127,93,13][j]} ${[67,39,100,130][j]}) scale(${[.63,.49,1.07,.7][j]})">
          ${list(3,k=>`<ellipse rx="${15+k*21}" ry="${4+k*5}" stroke="${k===1?paper:ink}" fill="none" stroke-width="1.2"/>`)}</g>`)+token(85,40,.98));
    case 'window':
      return panel(block(night)+(mark==='window'?token(90,63,2.35):d('M43 14H137V110H43Z',sky))+
        d('M89 0H91V43A21 21 0 0 1 111 62H69A21 21 0 0 1 89 43Z',ink)+
        (mark==='window'&&hit?d('M80 62H100A10 10 0 0 1 80 62',paper):'')+
        list(5,j=>leaf(17+3*j,135-8*j,j%2?-69:7,ink)+leaf(154,137-9*j,j%2?-80:16,ink))+
        (mark==='window'?'':token(66,77,1.12)));
    case 'house':
      return panel(block(sky)+hillside()+d('M78 77V53L112 26L146 53V78Z M67 56L112 19L158 56Z',ink)+
        d('M66 134C148 119 45 94 107 81C68 100 203 120 125 134Z','#40759e')+
        list(6,j=>leaf(8+j*7,137,j%2?-60:13,ink))+ (mark==='window'?token(108,66,.4):token(48,59,1.12)));
    case 'lane':
      return panel(block(sky)+d('M0 68L88 43L180 71V134H0Z',blue)+
        d('M52 86H127L180 134H0Z','#9bbec7')+d('M0 0H25L76 55V88L0 130Z',night)+
        d('M107 58L155 7H180V134L107 87Z','#42708b')+
        d('M0 0H40L82 58L66 48L5 0ZM96 64L162 0H180V10L116 59Z',ink)+
        d('M8 23L40 48V109L8 126Z M51 55L64 65V95L51 103Z M136 72L167 54V124L136 105Z',ink)+
        d('M114 76L126 70V96L114 89Z M0 134L75 88H103L43 134Z',blue)+
        '<path d="M15 4Q90 64 176 3 M50 23Q102 56 143 25" stroke="#152d3a" stroke-width="1.1" fill="none"/>'+
        (mark==='window'?token(89,72,.49):token(91,54,1.08)));
    case 'steps':
      return panel(block('#accfe0')+d('M0 0H81L0 81Z M180 52V134H98Z',blue)+
        d('M0 12L12 0H20L0 20Z M0 52L52 0H60L0 60Z M180 67V73L119 134H113Z M180 107V115L161 134H153Z',night)+
        steps(42,117,37,true)+steps(89,95,38,false)+steps(95,49,37,true)+steps(141,25,38,false)+token(42,40,1));
    case 'gate':
      return panel(block('#63869c')+d('M0 107H180V134H0Z',blue)+d('M44 9H133V110H44Z',ink)+
        d('M52 17H125V108H52Z',mint)+d('M52 77L125 34V108H52Z M52 108H125L164 134H17Z',aqua)+
        d('M52 17L106 35V130L52 108Z',night)+d('M62 30L98 41V73L62 63Z',blue)+disk(97,90,3,paper)+token(125,71,1.03));
    case 'bridge':
      return panel(block(sky)+d('M0 85Q90 27 180 66V134H0Z',aqua)+d('M0 92H180V134H0Z',blue)+
        d('M0 83L50 98L0 119ZM180 85L125 102L180 113Z',night)+
        d('M0 51Q90 26 180 51V98H139A49 42 0 0 0 41 98H0Z',ink)+
        '<path d="M0 42Q90 20 180 42 M32 119H123M69 111H109" fill="none" stroke="#244157" stroke-width="2"/>'+
        list(10,j=>d('M'+(j*20)+' '+f(39-12*Math.sin(Math.PI*j/9))+'h3v16h-3Z',ink))+
        d('M59 111H120V113H59ZM91 121H138V123H91Z',sky)+token(77,75,.93));
    case 'grove':
      return panel(block(mint)+d('M0 67Q67 105 180 60V134H0Z',aqua)+
        list(5,j=>{
          const x=12+39*j,y=[47,70,32,44,75][j];
          return disk(x,y,36,['#32705f','#80a783','#488d77','#427864','#194753'][j])+
            d('M'+x+' '+y+'l4 88h-7Z M'+x+' '+(y+30)+'l-19 -18l19 12l16 -21l-16 28Z',night);
        })+d('M0 134V106Q84 91 180 121V134Z',ink)+token(77,56,1.29));
    case 'moon':
      return panel(block(night)+disk(122,40,26,paper)+disk(111,33,23,night)+
        d('M0 90L73 55L152 93L180 78V134H0Z',blue)+d('M0 134V105L123 87L180 103V134Z',ink)+token(55,66,1.18));
    case 'bell':
      return panel(block(mint)+d('M0 0H180V20H0Z M91 16H94V34H91Z',ink)+
        disk(92,37,6,ink)+disk(92,94,10,blue)+
        d('M57 94H127Q119 86 118 63A26 26 0 0 0 66 63Q66 89 57 94Z',night)+
        d('M59 89H125L127 94H57Z',sky)+
        list(3,j=>`<path d="M${47-10*j} ${55-j*4}q-11 ${15+4*j} 0 ${30+8*j} M${137+10*j} ${55-j*4}q11 ${15+4*j} 0 ${30+8*j}" fill="none" stroke="#205866" stroke-width="2"/>`)+
        token(92,65,.83));
    case 'paper':
      return panel(block('#f4dfb3')+d('M0 0H104L36 134H0Z',aqua)+
        d('M187 44L110 134H180Z',blue)+disk(45,43,24,night)+d('M0 109L180 84V92L0 117Z',ink)+token(108,60,1.19));
  }
}

// A continuous strip of paper. One equal-width peak per sentence, with
// the same baseline and the same height per letter across the whole strip.
export function echoScroll(hits:boolean[],mark:WordMark,counts:number[]){
  const w=hits.length*104,unit=72/Math.max(...counts);
  const ridge=(base:number,amplitude:number,c:string)=>{
    const start='M0 '+base;
    return d(start+counts.map((n,i)=>{
      const x=i*104,y=f(base-amplitude*n*unit),near=f((base+y*2)/3);
      return ' C'+(x+20)+' '+base+' '+(x+29)+' '+y+' '+(x+52)+' '+y+
        ' C'+(x+66)+' '+y+' '+(x+77)+' '+near+' '+(x+82)+' '+f((y+base)/2)+
        ' Q'+(x+95)+' '+base+' '+(x+104)+' '+base;
    }).join('')+' L'+w+' 142H0Z',c);
  };
  return svg(w,142,d('M0 0H'+w+'V142H0Z','#f8eed7')+
    ridge(88,1,aqua)+ridge(94,.71,'#366c68')+ridge(101,.43,'#214854')+
    d('M0 88H'+w+'V89H0Z','#fff7da')+
    hits.map((hit,i)=>{
      const x=i*104+52,y=f(88-unit*counts[i]);
      return `<g data-rail="${i}" data-peak="${y}" data-letters="${counts[i]}">
        <path d="M${x} ${y}V88" stroke="#f8f2da" stroke-width="1" stroke-dasharray="2 3"/>
        ${disk(x,y,2.35,ink)}
        ${hit?wordMark(mark,x,mark==='flower'?113:117,mark==='ribbon'?.93:.68):''}
        <rect x="${i*104}" width="104" height="142" fill="transparent"/></g>`;
    }).join(''));
}
