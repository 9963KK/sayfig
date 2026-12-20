// Only a click transfers the example. No user-entered content in links, history
// state or referrer. The chat page consumes the tab-local draft once.
const key='sayfig.example.v1';
export const maxDraft=3200;
export function offerDraft(example) {
  if(location.protocol==='file:')return false;
  try{
    sessionStorage.setItem(key,JSON.stringify({...example,expires:Date.now()+120000}));
    location.assign('../#example');
    return true;
  }catch{return false}
}

export function takeDraft() {
  if(location.hash!=='#example')return;
  try{
    const raw=sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    history.replaceState(history.state,'',location.pathname+location.search);
    const example=JSON.parse(raw);
    if(typeof example?.text==='string'&&example.text.length<=maxDraft&&example.expires>Date.now())
      return {text:example.text,style:typeof example.style==='string'?example.style:'auto'};
  }catch{}
}
