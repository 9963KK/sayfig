// Small geometric marks in the five colours of the Sayfig wordmark.
const blue='#182bdd', red='#ff391c', green='#049552', yellow='#ffca12', black='#14151a';
const svg = (shapes, box='0 0 48 40') => '<svg viewBox="'+box+'" aria-hidden="true">'+shapes+'</svg>';
const rect = (x,y,w,h,c) => '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>';
const dot = (x,y,r,c) => '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
const path = (d,c,w=0) => '<path d="'+d+'" '+(w?'fill="none" stroke="'+c+'" stroke-width="'+w+'"':'fill="'+c+'"')+'/>';
function bloom(x,y,r,c,centre) {
  let petals='';
  for(let i=0;i<14;i++) petals+='<ellipse rx=".195" ry=".48" cy="-.52" transform="rotate('+i*360/14+')" fill="'+c+'"/>';
  return '<g transform="translate('+x+' '+y+') scale('+r+')">'+petals+dot(0,0,.28,centre)+'</g>';
}
function dots(d,width,count) {
  const p=document.createElementNS('http://www.w3.org/2000/svg','path');
  p.setAttribute('d',d);
  const length=p.getTotalLength();
  return Array.from({length:count},(_,i)=>{
    const {x,y}=p.getPointAtLength(i*length/(count-1));
    return dot(x,y,width,[blue,red,black,green,yellow][Math.floor(5*i/count)]);
  }).join('');
}
const grid=rect(3,3,42,34,black)+rect(5,5,12,16,red)+rect(19,5,11,16,'#faf8f1')+
  rect(5,23,25,12,blue)+rect(32,5,11,8,yellow)+rect(32,15,11,20,'#faf8f1');

export function illustration() {
  return svg(dots('M6 92C56 104 34 5 87 15S106 110 162 90Q183 82 199 62',4.5,29)+
    path('M216 116Q212 65 230 40M252 116L281 67',black,3.6)+
    path('M216 109Q151 108 160 107Q164 74 216 109M216 109Q221 65 252 65Q254 91 216 109',green)+
    bloom(233,40,40,red,black)+bloom(283,76,30,blue,yellow)+
    rect(319,3,146,112,black)+rect(323,7,39,50,yellow)+rect(366,7,57,50,'#faf8f1')+
    rect(427,7,34,50,green)+rect(323,61,73,50,blue)+rect(400,61,23,50,'#faf8f1')+
    rect(427,61,34,50,red),'0 0 466 118');
}
const marks={
  'read-lists':()=>path('M2 35V19a15 15 0 0 1 30 0v16Z',red)+path('M16 35V19a15 15 0 0 1 30 0v16Z',blue)+path('M16 35V19a15 15 0 0 1 8-13.27A15 15 0 0 1 32 19V35Z',black),
  'read-revisions':()=>rect(5,7,38,31,black)+rect(7,15,34,21,'#faf8f1')+rect(5,5,38,10,red)+rect(11,2,4,9,black)+rect(33,2,4,9,black)+path('M14 25L21 31L33 19',green,3),
  'read-directions':()=>dot(24,20,18,yellow)+path('M10 34L20 15L38 6L29 24Z',blue)+path('M10 34L20 15L29 24Z',red)+dot(24,20,3,black),
  'read-options':()=>path('M3 34V18A10 10 0 0 1 23 18V34Z',green)+path('M27 34V18A9 9 0 0 1 45 18V34Z',red)+rect(24,21,23,5,black)+dot(13,17,5,yellow),
  'read-groups':()=>[red,blue,green].map((ink,i)=>{
    const diamond=y=>'<g transform="translate('+(8+16*i)+' '+y+')">'+path('M0 -7L8 0 0 7 -8 0Z',ink)+dot(0,0,2,yellow)+'</g>';
    return rect(7+16*i,2,2,36,ink)+(i!==2?diamond(12):'')+(i?diamond(28):'');
  }).join(''),
  'read-sources':()=>rect(2,4,8,32,blue)+rect(16,4,30,9,red)+rect(16,18,30,9,blue)+rect(16,31,18,5,blue),
  'read-rates':()=>rect(2,7,19,9,blue)+rect(11,24,10,9,blue)+rect(26,7,8,9,red)+dot(34,11.5,4.5,red)+rect(26,24,16,9,red)+dot(42,28.5,4.5,red),
  'read-schedule':()=>rect(4,6,25,8,blue)+rect(21,18,21,8,red)+rect(4,30,14,6,green)+rect(21,6,8,20,yellow),
  'read-passage':()=>path('M24 35L3 17Q11 4 24 4Z',blue)+path('M24 35V4Q38 4 45 17Z',red)+dot(24,34,4,black),
  'read-voices':()=>dot(14,10,8,blue)+path('M2 33Q12 6 26 33Z',blue)+dot(34,16,7,red)+path('M22 37Q33 10 46 37Z',green),
  reading:()=>rect(4,4,12,30,blue)+rect(18,4,12,30,yellow)+rect(32,4,12,30,red)+dot(24,22,5,black),
  'map-flow':()=>path('M7 25H19L31 10H41M19 25L29 33H42',black,3)+dot(7,25,6,blue)+dot(19,25,4,black)+dot(40,10,6,green)+rect(35,28,10,10,red),
  'map-tree':()=>path('M24 9Q24 18 14 19T6 32M24 9Q24 18 33 19T41 32M24 9V33',green,2)+dot(24,9,7,red)+dot(6,32,5,blue)+dot(24,32,5,green)+dot(41,32,5,blue),
  evaluation:()=>path('M3 20Q23 -7 45 20Q23 47 3 20Z',blue)+dot(24,20,10,'#fffefa')+dot(24,20,6,red),
  dependencies:()=>rect(7,4,12,10,green)+rect(7,26,12,10,blue)+path('M19 9H24V31H19M24 20H36',black,3)+dot(38,20,7,red),
  'map-network':()=>path('M7 23L22 7L41 20L24 34L22 7',black,2)+dot(7,23,6,red)+dot(22,7,6,blue)+dot(41,20,6,green)+dot(24,34,6,yellow),
  understand:()=>path('M3 6H26M3 15H19M3 24H13',black,3)+dot(31,22,10,blue)+dot(31,22,6.5,'#fffefa')+path('M37 29l8 8',blue,3.5)+dot(31,22,3,red),
  composition:()=>dot(12,10,9,red)+path('M24 1H44V21A20 20 0 0 1 24 1Z',blue)+rect(3,22,23,7,yellow)+rect(3,31,23,7,green)+path('M27 38H44V21Z',black),
  stream:()=>rect(4,23,7,13,blue)+rect(15,10,7,26,blue)+rect(26,17,7,19,green)+dot(41,8,4,red)+path('M41 14V36',black,1.5),
  'period-comparison':()=>path('M3 12L15 5L29 12L43 4',green,3)+rect(4,18,40,1,black)+rect(12,18,6,8,red)+rect(26,15,6,3,blue)+rect(37,18,6,6,yellow)+[8,18,28,40].map((x,i)=>dot(x,[35,32,36,31][i],3,blue)).join(''),
  route:()=>dots('M3 28C16 28 5 5 22 6S20 38 36 34Q44 32 45 20',2.1,17),
  flowers:()=>bloom(24,20,19,red,black),
  mosaic:()=>grid,
  trend:()=>path('M3 33L17 15L28 25L45 6',blue,3)+dot(17,15,4,blue)+dot(28,25,4,blue)+dot(44,6,4,red),
  chart:()=>rect(4,4,39,8,green)+rect(4,16,21,8,black)+rect(4,28,30,8,green),
  columns:()=>rect(5,15,10,21,yellow)+rect(19,4,10,32,red)+rect(33,23,10,13,black),
  donut:()=>path('M24 6a14 14 0 1 0 14 14',blue,8)+path('M24 6a14 14 0 0 1 14 14',red,8),
  segments:()=>rect(2,13,23,14,blue)+rect(27,13,11,14,red)+rect(40,13,6,14,yellow),
  radar:()=>path('M24 2L43 16L36 36H12L5 16Z',black,1.5)+path('M24 6L36 18L35 34L19 27L10 16Z',green),
  heatmap:()=>Array.from({length:12},(_,i)=>rect(3+i%4*11,5+Math.floor(i/4)*11,9,9,[blue,'#c9cfef',green,'#ffe089',blue][(i*3)%5])).join(''),
  progress:()=>rect(3,9,42,9,'#dfded9')+rect(3,9,35,9,blue)+rect(3,22,42,9,'#dfded9')+rect(3,22,24,9,green),
  hero:()=>dot(19,20,16,red)+rect(30,5,12,30,black),
  stats:()=>[3,18,33].map((x,i)=>rect(x,8,12,17,[red,blue,green][i])+rect(x,29,12,3,black)).join(''),
  heading:()=>rect(3,9,43,12,blue)+rect(3,25,30,5,black),
  text:()=>[42,38,42,25].map((w,i)=>rect(3,6+i*8,w,4,black)).join(''),
  callout:()=>rect(4,3,6,34,yellow)+rect(15,9,30,6,black)+rect(15,22,24,6,black),
  cards:()=>rect(3,5,18,30,red)+rect(25,5,19,30,blue),
  quote:()=>path('M4 22Q4 10 21 5V12Q12 14 12 20H21V35H4ZM27 22Q27 10 44 5V12Q35 14 35 20H44V35H27Z',green),
  svg:()=>dot(13,14,10,red)+path('M8 34L27 5L45 34Z',blue),
  actions:()=>rect(2,11,44,18,black)+path('M12 20H34M28 14L34 20L28 26','white',2),
  compare:()=>rect(4,5,19,30,green)+rect(25,5,19,30,yellow)+path('M4 14H44M4 25H44','#faf8f1',2),
  steps:()=>path('M3 35V25H17V15H31V5H45V35Z',blue),
  timeline:()=>path('M12 4V36',black,2)+[7,20,33].map((y,i)=>dot(12,y,4,[blue,red,green][i])+rect(21,y-2,22,4,black)).join(''),
  roadmap:()=>rect(2,19,44,2,black)+dot(8,20,6,blue)+dot(24,20,6,red)+dot(40,20,6,green),
  diagram:()=>path('M10 20H24M24 20V9H35M24 20V31H35',black,2)+dot(10,20,8,red)+rect(30,3,13,13,blue)+rect(30,24,13,13,green),
  layers:()=>[23,15,7].map((y,i)=>path('M4 '+y+'l20 -7 20 7-20 8Z',[black,green,yellow][i])).join('')
};
export function mark(row,index) {
  if(row.icon) return svg(path(row.icon,black,1.5),'-4 -2 32 28');
  if(row.colors) return svg(row.colors.map((c,i)=>rect(3+i*14,7,14,26,c)).join(''));
  if(marks[row.id]) return svg(marks[row.id]());
  return '<span class="mono">'+String(index+1).padStart(2,'0')+'</span>';
}
