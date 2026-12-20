// 画布的渲染引擎：拿到（可能还没生成完的）参数，按组件画出来，用 morph 只更新变化的部分。
// 流式中：空的块显示骨架；正在写的那段文字末尾有一个光标；内容变长时跟着往下滚（访客往上翻过就不打扰）。
// 新出现的块和条目播放出现动画（同一批依次错开）。
import { bindReading } from './reading-evidence.js';
import { createComposer, type Panel } from './layouts.js';
import { bindBlock } from './data.js';
import { morph } from './morph.js';
import { REGISTRY } from './components.js';
import { esc, md, link, fmt, num, list, rateFormatter } from './text.js';
import { normalizeSpec } from './normalize.js';
import { partTypes, seriesProblem } from './relations.js';
import type { BoardSpec, Ctx } from './types.js';

export type EngineOptions = {
  /** 滚动容器：内容变长时跟着滚 */
  scroller?: () => HTMLElement | null;
  ask?(q: string): void;
  open?(path: string): void;
};

export function createEngine(root: HTMLElement, opts: EngineOptions = {}) {
  let spec: BoardSpec = {};
  let live = false, raf = 0, title = '';
  const ctx = (isLive: boolean): Ctx => ({ esc, md, link, fmt, num, list, live: isLive });

  // 一帧内只比较变动的块。稳定 id 可在重排时保留节点、焦点与选区。
  type Slot = { el: HTMLElement; html: string; fingerprint: string; component?: unknown };
  let slots = new Map<string, Slot>();
  const heading = document.createElement('h2');
  heading.className = 'title';
  const composer = createComposer(root, heading);
  bindReading(root);

  function paint(s: BoardSpec, isLive: boolean) {
    const panels: Panel[] = [];
    if (heading.textContent !== (s.title ?? '')) heading.textContent = s.title ?? '';
    const c = ctx(isLive);
    const next = new Map<string, Slot>();
    for (const [i, block] of (s.blocks ?? []).slice(0, 10).entries()) {
      let b;
      try { b = bindBlock(block, s.datasets); }
      catch (error) {
        if (!isLive) throw error;
        // 数据还未收全时，使用组件的占位样式。
        b = block;
      }
      const comp = b.type ? REGISTRY.get(b.type) : undefined;
      let key = typeof b.id === 'string' && b.id ? 'id:' + b.id : '#' + i;
      if (next.has(key)) key = '#' + i;
      const existing = slots.get(key);
      const slot: Slot = existing ?? { el: document.createElement('section'), html: '', fingerprint: '' };
      next.set(key, slot);
      const el = slot.el;
      if (!existing) el.className = 'block';
      panels.push({ el, data: b });
      const fingerprint = JSON.stringify([isLive, b]);
      if (slot.fingerprint === fingerprint && slot.component === comp) continue;
      let html = '';
      if (comp) {
        try {
          const pending = isLive && (partTypes.has(comp.type) || comp.type==='trend');
          const values = pending ? list(b).filter(x=>num(x.value)!==null && typeof x.label==='string') : [];
          if (pending && (partTypes.has(comp.type) || seriesProblem({...b,items:values}))) {
            // Until the denominator and dates are known, show observations, not a false whole or line.
            const parts=partTypes.has(comp.type);
            const max=values.reduce((n,x)=>Math.max(n,x.value),0);
            const bars=parts&&max>0&&values.every(x=>x.value>=0&&(x.unit??b.unit)===(values[0].unit??b.unit));
            html = values.length ? '<div class="pending-series ui'+(bars?' pending-bars':'')+'">'+values.map(x=>
              '<span>'+esc(x.label)+(bars?'<i style="--amount:'+(x.value/max*100)+'%"></i>':'')+
              '<b>'+fmt(x.value)+esc(x.unit??b.unit)+'</b></span>').join('')+
              '<small>'+(parts?'先看原值，收齐后计算份额':'正在核对数据…')+'</small></div>' : comp.skeleton ?? '';
          } else {
            const context = b.measure==='growthRate' ? {...c,fmt:rateFormatter(list(b).map(x=>x.value))} : c;
            html = comp.empty?.(b, context) ? (isLive ? comp.skeleton ?? '' : '') : comp.render(b, context);
          }
        } catch (error) {
          // 自定义组件可能还缺字段，不让一个预览中断其它块。
          if (!isLive) throw error;
          html = slot.html;
        }
      }
      if (html !== slot.html) {
        morph(el, html, existing ? onEnter : undefined);
        if (!slot.html && html) onEnter(el);
      }
      el.dataset.type = comp?.type ?? '';
      Object.assign(slot, { html, component: comp, fingerprint });
    }
    for (const [key, slot] of slots) if (!next.has(key)) slot.el.remove();
    slots = next;
    composer.render(panels, isLive);
  }

  /** 新出现的节点：出现动画，同一批依次错开 */
  let batch = new Map<Node, number>();
  const onEnter = (el: Element) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const parent = el.parentNode ?? root;
    const k = batch.get(parent) ?? 0;
    batch.set(parent, k + 1);
    el.classList.add('rt-enter');
    (el as HTMLElement).style?.setProperty('--k', String(k));
    // 只认它自己的动画结束（子元素的动画会冒泡上来，例如连线的描画）
    const done = (e: Event) => { if (e.target !== el) return; el.classList.remove('rt-enter'); el.removeEventListener('animationend', done); };
    el.addEventListener('animationend', done);
  };

  /** 光标：放在最后一段有文字的元素末尾（正在写的地方） */
  function caret(on: boolean) {
    root.querySelectorAll('.rt-caret').forEach((x) => x.classList.remove('rt-caret'));
    if (!on) return;
    // 最后一段有文字的地方（最新的块可能还没有文字：那就停在前面最后写到的位置）
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement?.closest('.ui, [hidden]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
    let last: Text | null = null;
    for (let n = walker.nextNode(); n; n = walker.nextNode()) if (n.nodeValue?.trim()) last = n as Text;
    last?.parentElement?.classList.add('rt-caret');
  }

  function draw() {
    raf = 0;
    const sc = opts.scroller?.() ?? null;
    const near = sc ? sc.scrollHeight - sc.scrollTop - sc.clientHeight < 80 : false;
    batch = new Map();
    paint(spec, live);
    root.setAttribute('aria-busy', String(live));
    title = String(spec.title ?? '');
    root.classList.toggle('live', live);
    caret(live);
    if (live && near && sc) sc.scrollTop = sc.scrollHeight;
  }

  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const o = t.closest<HTMLElement>('[data-open]');
    if (o) { e.preventDefault(); opts.open?.(o.dataset.open!); return; }
    const h = t.closest<HTMLElement>('[data-href]');
    if (h) { window.open(h.dataset.href!, '_blank', 'noopener'); return; }
    const a = t.closest<HTMLElement>('[data-ask]');
    if (a) opts.ask?.(a.dataset.ask!);
  });
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-open], [data-href]');
    if (el) { e.preventDefault(); el.click(); }
  });

  return {
    /** 参数又生成了一些（live），或者已经完整（live=false）。同一帧里多次更新只画最后一次 */
    update(next: BoardSpec, isLive = true) {
      spec = normalizeSpec(next, isLive); live = isLive; title = String(spec.title ?? ''); // 先纠正常见的小错（blocks 写成字符串、忘了 type …）
      if (!raf) raf = requestAnimationFrame(draw);
    },
    /** 立刻画（不等下一帧） */
    flush() { if (raf) { cancelAnimationFrame(raf); draw(); } },
    reset() { cancelAnimationFrame(raf); raf = 0; spec = {}; live = false; title = ''; slots.clear(); composer.reset(); root.replaceChildren(); root.setAttribute('aria-busy','false'); root.classList.remove('live'); },
    composer,
    title: () => title,
  };
}
