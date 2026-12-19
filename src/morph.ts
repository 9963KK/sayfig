// 极简的 DOM 对比更新：拿新的 HTML 和现有节点逐个比，只改变了的地方——
// 文字节点改内容，属性对齐，新出现的节点插进去（并通知 onEnter 播放出现动画），多余的删掉。
// 流式生成时同一个节点会被更新几十次，这样已经画好的部分不闪、不重建，悬停和选中文字都不受影响。
// 约定：以 rt- 开头的 class 是运行时加的（出现动画、光标），对比时保留；没写 style 的节点保留运行时的 style。
export function morph(target: Element, html: string, onEnter?: (el: Element) => void) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  patchChildren(target, tpl.content, onEnter);
}

function patchChildren(a: Node, b: Node, onEnter?: (el: Element) => void) {
  const ac = Array.from(a.childNodes), bc = Array.from(b.childNodes);
  bc.forEach((y, i) => {
    const x = ac[i];
    if (!x) { a.appendChild(y); if (y.nodeType === 1) onEnter?.(y as Element); return; }
    if (x.nodeType !== y.nodeType || (x.nodeType === 1 && (x as Element).tagName !== (y as Element).tagName)) {
      a.replaceChild(y, x); if (y.nodeType === 1) onEnter?.(y as Element); return;
    }
    if (x.nodeType === 3 || x.nodeType === 8) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; return; }
    patchAttrs(x as Element, y as Element);
    patchChildren(x, y, onEnter);
  });
  for (let i = ac.length - 1; i >= bc.length; i--) a.removeChild(ac[i]);
}

function patchAttrs(x: Element, y: Element) {
  for (const { name, value } of Array.from(y.attributes)) {
    if (name === 'class') {
      const rt = Array.from(x.classList).filter((c) => c.startsWith('rt-'));
      const want = [value, ...rt].filter(Boolean).join(' ');
      if (x.getAttribute('class') !== want) x.setAttribute('class', want);
    } else if (x.getAttribute(name) !== value) x.setAttribute(name, value);
  }
  for (const { name } of Array.from(x.attributes)) {
    if (y.hasAttribute(name)) continue;
    if (name === 'style') {
      const order = (x as HTMLElement).style?.getPropertyValue('--k');
      x.removeAttribute('style');
      if (order) (x as HTMLElement).style.setProperty('--k', order);
      continue;
    }
    if (name === 'class') { const rt = Array.from(x.classList).filter((c) => c.startsWith('rt-')); if (rt.length) { x.setAttribute('class', rt.join(' ')); continue; } }
    x.removeAttribute(name);
  }
}
