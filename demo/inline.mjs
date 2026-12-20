// A week fits one desktop row. Smaller layouts divide records into compact
// rows so the last day does not land on a line of its own.
export function periodGrid(container,n){
  container.style.setProperty('--n',n);
  container.style.setProperty('--wide',n<=7?n:Math.ceil(n/2));
  container.style.setProperty('--narrow',[4,7,8,10,11,12].includes(n)?4:3);
}

// Shadow roots keep the example's controls, SVG IDs and styles local. The
// same controller also runs the standalone, offline entry.
export function inlineView(host,markup,css=''){
  const root=host.attachShadow({mode:'open'});
  root.innerHTML=markup;
  const style=document.createElement('style');
  style.textContent=`
    :host{display:block;min-width:0;container:inline-view / inline-size}
    .embedded>main{width:100%;margin:0}
    .embedded .heading,.embedded .intro{padding:10px 0 16px}
    .embedded h1{font-size:clamp(19px,2.7cqi,24px);letter-spacing:-.035em}
    .embedded h1+p{font-size:14px;line-height:1.7;margin-top:6px}
    .embedded :where(input,button,select,textarea,summary):focus-visible{outline-offset:2px}
  `+css;
  root.append(style);
  return root;
}
