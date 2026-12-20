import {inlineView} from '../inline.mjs';
import {mountUnderstanding} from '../understand/controller.mjs';
import {mountComposition} from '../composition/controller.mjs';
import {mountPeriods} from '../compare/controller.mjs';
import understanding from '../understand/page.html';
import composition from '../composition/page.html';
import periods from '../compare/page.html';

const previews=new Map([
  ['understand',[understanding,mountUnderstanding]],
  ['composition',[composition,mountComposition]],
  ['period-comparison',[periods,mountPeriods]]
]);

export function trialFor(id,container,options) {
  const preview=previews.get(id);
  if(!preview)return;
  const [markup,mount]=preview;
  const host=document.createElement('div');
  host.className='try-here';
  container.append(host);
  const root=inlineView(host,markup,`
    :host{color-scheme:light}
    .embedded .switch{gap:clamp(13px,3.5cqi,36px)}
    .embedded .heading{padding-top:3px;gap:12px}
    .embedded .intro{padding-top:0}
    .embedded .intro p{margin-top:4px}
    .embedded .workspace{padding:12px 0 4px}
    .embedded #content{margin-bottom:0}
    .embedded #grid{column-gap:16px}
    .embedded .line{flex-wrap:wrap}
    @container inline-view (min-width:580px) and (max-width:760px){
      .embedded #grid{grid-template-columns:1fr 1fr}
    }
  `);
  return mount(root,options);
}
