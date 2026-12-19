export const CANVAS_THEMES = [
  { id:'alpine', name:'山岚', colors:['#e0f2ee','#077a70','#ffad61'] },
  { id:'folio', name:'纸刊', colors:['#faf4e7','#aa3826','#28251e'] },
  { id:'orbit', name:'极夜', colors:['#1d2240','#ae9aff','#70e6dc'] },
  { id:'sport', name:'竞速', colors:['#202324','#c6f554','#f9f9f2'] },
  { id:'classic', name:'经典', colors:['#f5f7fa','#7895ae','#b5cede'] },
] as const;
export type CanvasTheme = (typeof CANVAS_THEMES)[number]['id'];
const scene=(body:string)=>'url("data:image/svg+xml,'+encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 200" width="440" height="200">'+body+'</svg>')+'")';
function pines(count:number,start:number,step:number,y:number,slope:number,base:number,ink:string){
  return Array.from({length:count},(_,i)=>{
    const h=base*(.32+((i*31+7)%17)/21);
    return `<path transform="translate(${start+i*step} ${y+i*slope}) scale(${h/30})" fill="${ink}" d="M0 -30L-4 -18H-2L-6 -10H-3L-8 -1H-1V2H1V-1H8L3 -10H6L2 -18H4Z"/>`;
  }).join('');
}
const alpine=scene(`
 <defs><linearGradient id="lake" x2="0" y2="1"><stop stop-color="#97d5c6"/><stop offset="1" stop-color="#d7eee1"/></linearGradient></defs>
 <circle cx="292" cy="69" r="47" fill="#ffe5be" opacity=".65"/>
 <circle cx="292" cy="69" r="36" fill="#ffb36b"/>
 <path fill="white" opacity=".78" d="M242 40h-99q9-4 26-4q17-14 27-3q18-5 25 4zM330 24h86q-1-3-15-4q-12-11-27-2q-11-3-19 3z"/>
 <path fill="#abd7ce" d="M0 117L91 92L123 79L141 85L181 55L195 58L205 49L235 81L257 66L278 87L309 69L348 88L400 42L440 35V200H0Z"/>
 <path fill="#f1f7e9" d="M158 73L181 55L195 58L205 49L228 75L205 61L208 70L181 60Z"/>
 <path fill="#75bdb2" d="M0 117L117 95L160 80L213 97L250 104L303 87L322 71L333 75L376 41L393 46L412 29L440 47V152H0Z"/>
 <path fill="#4f9f99" d="M251 125L300 100L331 78L376 41L362 69L350 74L335 107L412 29L401 70L440 52V137Z"/>
 <path fill="#f6f7e8" d="M335 74L376 41L393 46L412 29L440 47L416 41L414 50L408 43L391 61L392 50L377 49L363 63L365 56Z"/>
 <path fill="#49978e" d="M0 80Q114 87 218 117L277 139H0Z"/>
 <path fill="#2b7f78" d="M440 74L363 86L290 113L235 130H440Z"/>
 <path fill="url(#lake)" d="M0 122H440V200H0Z"/>
 <path fill="#fff3d8" opacity=".95" d="M211 125h78l-29 3h-62zM128 144h102l-31 2h-93zM256 136h71l-13 2h-55zM183 154h94l-37 3h-90zM170 173h102l28 3H163z"/>
 <path fill="#367e73" d="M0 119L110 109L173 121L208 133H0Z"/>
 ${pines(23,37,6,113,.8,16,'#367e73')}
 <path fill="#16615f" d="M440 90L372 118L313 129L264 147L330 148L440 144Z"/>
 ${pines(28,300,5.5,137,-1.1,20,'#16615f')}
 <path fill="#104c4c" d="M0 131L71 138L183 173L234 200H0Z"/>
 ${pines(16,0,11,133,2.75,29,'#104c4c')}
 <path fill="#104747" d="M440 124Q363 153 319 161T220 200H440Z"/>
 ${pines(22,273,8,188,-2.15,45,'#104747')}
 ${pines(5,375,17,178,-2,77,'#0c393d')}
 <path d="M237 51q5-2 9 2q2-5 8-6m-32-8q4-1 7 2q2-4 6-5m28-9q3 0 6 2q2-4 6-4" stroke="#19555a" fill="none" stroke-width="1.6" stroke-linecap="round"/>
 <path fill="#fff" d="M234 145v-15l-10 15zM237 145v-10l5 10z"/><path d="M220 147h26l-5 3h-17z" fill="#1b5958"/>
`);
const orbit=scene(`
 <defs><radialGradient id="sky"><stop stop-color="#b7a0ff"/><stop offset=".38" stop-color="#7258d4"/><stop offset="1" stop-color="#303478" stop-opacity="0"/></radialGradient><linearGradient id="glow" x2=".8" y2="1"><stop stop-color="#83eddf"/><stop offset=".5" stop-color="#8a79ed"/><stop offset="1" stop-color="#172451"/></linearGradient></defs>
 <circle cx="283" cy="96" r="143" fill="url(#sky)"/><circle cx="283" cy="96" r="57" fill="url(#glow)"/>
 ${Array.from({length:8},(_,i)=>`<ellipse cx="283" cy="96" rx="${79+i*16}" ry="${10+i*4}" transform="rotate(-25 283 96)" stroke="#c3beff" stroke-opacity="${.85-.085*i}" fill="none"/>`).join('')}
 ${Array.from({length:48},(_,i)=>`<circle cx="${95+(i*71)%343}" cy="${(i*i*13+12)%199}" r="${i%5===1?1.3:.6}" fill="#fff"/>`).join('')}
 <circle cx="376" cy="22" r="5" fill="#9dfde7"/>
`);
const sport=scene(`<g transform="skewX(-25)" fill="#c5f364">${Array.from({length:12},(_,i)=>`<rect x="${135+i*29}" y="0" width="${i*2+1}" height="200" opacity="${.08+.072*i}"/>`).join('')}</g>`);
const folio=scene(`<circle cx="315" cy="99" r="72" fill="#cd5034"/>${Array.from({length:20},(_,i)=>`<path d="M110 ${125+i*4}Q200 ${45+i*7} 309 ${125+i*5}T480 ${78+i*5}" fill="none" stroke="#282621" stroke-width="1.5"/>`).join('')}`);
export const ART=`
:host([theme="alpine"]) {--art:${alpine}}
:host([theme="orbit"]) {--art:${orbit}}
:host([theme="sport"]) {--art:${sport}}
:host([theme="folio"]) {--art:${folio}}
`;
