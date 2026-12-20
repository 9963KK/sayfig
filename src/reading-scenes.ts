/** A cue is a literal reason to use an illustration. It is never used as
 * evidence for a word, for a character's feelings or for a real place. */
export type SceneKind='window'|'house'|'rain'|'lane'|'steps'|'gate'|'bridge'|'grove'|'bell'|'moon'|'paper';
export type SceneCue={kind:SceneKind;word?:string};
export type WordMark='window'|'ribbon'|'flower';

export function markFor(word:string):WordMark {
  if(/灯|烛|光/u.test(word))return 'window';
  if(/风/u.test(word))return 'ribbon';
  return 'flower';
}
export const markNames:Record<WordMark,string>={window:'金色方窗',ribbon:'红色飘带',flower:'红花'};
const scenes:[SceneKind,RegExp][]=[
  ['steps',/脚步声|脚印|足迹|鞋印|脚步/u],
  ['bell',/风铃|车铃|铃声|铃铛|铜铃|钟声/u],
  ['bridge',/石桥|木桥|桥头|桥上|小桥|桥边|过桥|桥下|拱桥/u],
  ['rain',/雨滴|水滴|下雨|落雨|雨水|水面|雨停|雨(?:还|仍|一直)?(?:没|未|不)停|雨(?:越下越|还在|落在|打在|下得)|雨点|水洼|池塘|涟漪|积水|湖面|河面|微雨|细雨|大雨|小雨|雨声/u],
  ['lane',/石板路|青石路|巷子|小巷|胡同|窄巷|长巷|街巷|街角|街口|老街|街道|街上|长街|窄街/u],
  ['gate',/大门|木门|铁门|门口|门缝|门槛|开门|推开.{0,3}门|门开|门关/u],
  ['grove',/树叶|叶子|树林|树梢|树冠|林间|松林|柳树|树影|树下|树枝|树间|森林|满树|落叶|枝头/u],
  ['moon',/月亮|月牙|月色|弯月|月光|明月|满月/u],
  ['house',/窗里|窗外|窗内|窗户|小屋|房子|屋顶|楼上|楼下|家里|巷口/u],
  ['window',/台灯|灯笼|灯火|灯光|路灯|灯|烛光|烛火|窗/u]
];

export function sceneCue(line:string):SceneCue {
  for(const [kind,pattern] of scenes){
    const match=pattern.exec(line);
    if(!match)continue;
    if(/(?:不见|没有|不曾|并无|没了|无)\S{0,2}$/u.test(line.slice(0,match.index)))continue;
    return {kind,word:match[0]};
  }
  return {kind:'paper'};
}
