import { validateSpec } from './tool.js';
import type { BoardSpec } from './types.js';

export type HistoryState = { pages: BoardSpec[]; index: number };

/** 可选的应用层版本记录。只收录完整快照，保存到哪里由宿主决定。 */
export class BoardHistory {
  #pages: BoardSpec[] = [];
  #index = -1;
  readonly limit: number;

  constructor(limit = 30) {
    if (!Number.isSafeInteger(limit) || limit < 1) throw new RangeError('Expected a positive history limit');
    this.limit = limit;
  }

  get length() { return this.#pages.length; }
  get index() { return this.#index; }
  get canUndo() { return this.#index > 0; }
  get canRedo() { return this.#index + 1 < this.length; }
  get current(): BoardSpec | null { return structuredClone(this.#pages[this.#index] ?? null); }

  record(page: BoardSpec) {
    const errors = validateSpec(page, { strict: true });
    if (errors.length) throw new TypeError(errors[0]);
    if (JSON.stringify(page) === JSON.stringify(this.#pages[this.#index])) return;
    const saved = structuredClone(page);
    this.#pages.splice(this.#index + 1, Infinity, saved);
    if (this.length > this.limit) this.#pages.shift();
    this.#index = this.length - 1;
  }

  checkout(index: number) {
    if (!Number.isSafeInteger(index) || index < 0 || index >= this.length) throw new RangeError('Unknown history index');
    this.#index = index;
    return this.current!;
  }

  undo() { return this.canUndo ? this.checkout(this.#index - 1) : null; }
  redo() { return this.canRedo ? this.checkout(this.#index + 1) : null; }
  toJSON(): HistoryState { return { pages: structuredClone(this.#pages), index: this.#index }; }

  restore(state: HistoryState) {
    if (!Array.isArray(state?.pages) || state.pages.length > this.limit ||
        !Number.isSafeInteger(state.index) || state.index < (state.pages.length ? 0 : -1) ||
        state.index >= state.pages.length) throw new RangeError('Invalid history state or capacity');
    for (const page of state.pages) {
      const errors = validateSpec(page, { strict: true });
      if (errors.length) throw new TypeError(errors[0]);
    }
    this.#pages = structuredClone(state.pages);
    this.#index = state.index;
    return this.current;
  }
}
