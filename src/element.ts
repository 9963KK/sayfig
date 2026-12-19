// <gen-board>：可以放进任何页面的画布元素。样式在 Shadow DOM 里，不影响页面，也不被页面影响。
//   const board = document.querySelector('gen-board');
//   board.update(partialSpec)            // 参数还在生成：能画多少画多少（骨架、光标、跟着滚）
//   board.update(fullSpec, { final: true })  // 参数完整
//   board.reset()
//   board.addEventListener('genui-ask',  (e) => e.detail.q)     // 点了「接着问」的按钮
//   board.addEventListener('genui-open', (e) => e.detail.path)  // 点了站内链接
// 滚动容器：最近的 [data-genui-scroll] 祖先（没有就是父元素），内容变长时跟着往下滚。
import { startStream, type BoardStream, type StreamOptions } from './stream.js';
import { resolvePage, type PageResult } from './page.js';
import { createEngine } from './engine.js';
import { PRESENTATION } from './presentation.js';
import { CHARTS } from './charts.js';
import { LAYOUT_CSS } from './layout-style.js';
import { CSS } from './styles.js';
import { renderPNG, downloadPNG, type ImageOptions, type DownloadOptions } from './image.js';
export type { ImageOptions, DownloadOptions } from './image.js';
import type { BoardSpec, BlockPatch, PageInput } from './types.js';

export class GenBoard extends HTMLElement {
  #engine: ReturnType<typeof createEngine>;
  #active?: BoardStream;
  #committed: BoardSpec | null = null;
  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = CSS + PRESENTATION + CHARTS + LAYOUT_CSS;
    const wrap = document.createElement('div');
    wrap.className = 'gb';
    wrap.setAttribute('aria-live', 'polite');
    root.append(style, wrap);
    const fire = (name: string, detail: object) => this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
    this.#engine = createEngine(wrap, {
      scroller: () => (this.closest('[data-genui-scroll]') as HTMLElement | null) ?? this.parentElement,
      ask: (q) => fire('genui-ask', { q }),
      open: (path) => fire('genui-open', { path }),
    });
  }
  static observedAttributes = ['layout'];
  attributeChangedCallback(_name: string, _previous: string | null, value: string | null) {
    this.#engine.composer.setLayout(value);
  }
  get slideIndex() { return this.#engine.composer.slideIndex; }
  get slideCount() { return this.#engine.composer.slideCount; }
  goToSlide(index: number) { this.#engine.composer.go(index); }
  /** 画：final=false（默认）表示参数还在生成 */
  update(spec: PageInput, opts: { final?: boolean } = {}) {
    this.#active?.cancel();
    if (!opts.final) {
      const page = resolvePage(spec, this.#committed, true);
      if (page) this.#engine.update(page.spec, true);
      return;
    }
    let result;
    try { result = resolvePage(spec, this.#committed); }
    catch (error) { this.#restore(); throw error; }
    this.#commit(result);
    return result;
  }
  /** 按稳定 id 原子提交一个或多个字段的修改。 */
  patch(...patches: BlockPatch[]): PageResult {
    return this.update({ mode: 'patch', patches }, { final: true })!;
  }
  #commit(result: PageResult | null) {
    const previous = this.#committed;
    try {
      if (result) this.#committed = structuredClone(result.spec);
      this.#restore();
    } catch (error) {
      // 受信任的自定义组件也可能绘制失败，快照和 DOM 必须一起恢复。
      this.#committed = previous;
      this.#engine.reset();
      this.#restore();
      throw error;
    }
  }
  get snapshot() { return structuredClone(this.#committed); }
  toPNG(options?: ImageOptions) { return renderPNG(this, options); }
  downloadPNG(options?: DownloadOptions) { return downloadPNG(this, options); }
  #restore() {
    if (this.#committed) {
      this.#engine.update(this.#committed, false);
      this.#engine.flush();
    } else this.#engine.reset();
  }
  /** 每个实例只允许一个写入者。替换旧流后，迟到的片段会自动忽略。 */
  begin(options: StreamOptions = {}): BoardStream {
    this.#active?.cancel();
    const session = startStream(this.#committed, {
      preview: spec => { this.#engine.update(spec, true); this.#engine.flush(); },
      close: result => {
        this.#active = undefined;
        this.#commit(result);
      }
    }, options);
    if (!session.closed) this.#active = session;
    return session;
  }
  disconnectedCallback() { this.#active?.cancel(); this.#engine.flush(); }
  /** 立刻画完这一帧 */
  flush() { this.#active?.flush(); this.#engine.flush(); }
  reset() { this.#active?.cancel(); this.#committed = null; this.#engine.reset(); }
  /** 当前画的标题 */
  get boardTitle() { return this.#engine.title(); }
}

if (typeof customElements !== 'undefined' && !customElements.get('gen-board')) customElements.define('gen-board', GenBoard);
declare global { interface HTMLElementTagNameMap { 'gen-board': GenBoard } }
