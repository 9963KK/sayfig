// 先按工作日和周末分画幅，再在各自的区域内分天。
// 每次切分都以两侧的里程之比为准，未到达的记录不占面积。
export function partition(km, width, height) {
  const tiles = [];
  const distance = a => a.reduce((sum, n) => sum + n, 0);
  function divide(start, end, x, y, w, h) {
    if (end <= start) return;
    if (end === start + 1) {
      tiles.push({day: start, x, y, w, h});
      return;
    }
    // 工作日上排为周一到周三，下排为周四到周五。周末上下分割。
    const cut = start === 0 && end > 5 ? 5 :
      start === 0 && end > 3 ? 3 : start + 1;
    const vertical = cut === 5 || cut === 1 || cut === 4;
    const ratio = distance(km.slice(start, cut)) / distance(km.slice(start, end));
    const dx = vertical ? w * ratio : 0;
    const dy = vertical ? 0 : h * ratio;
    divide(start, cut, x, y, vertical ? dx : w, vertical ? h : dy);
    divide(cut, end, x + dx, y + dy, w - dx, h - dy);
  }
  divide(0, km.length, 0, 0, width, height);
  return tiles;
}
