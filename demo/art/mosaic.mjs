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

export const pigments = ['#f6bf18', '#f8f4e6', '#191b1d', '#174399', '#f8f4e6', '#e73a24', '#bb251e'];

export function mosaic(km, width, height, days) {
  const small = width < 520;
  const pad = small ? 16 : 26;
  const top = small ? 112 : 150;
  const ink = '#17181a';
  const line = small ? 4 : 6;
  const tiles = partition(km, width - 2 * pad, height - top - pad);
  return `<g transform="translate(${pad} ${top})" class="mosaic">` +
    tiles.map(({day, x, y, w, h}) => {
      const size = Math.min(small ? 36 : 58, w * .53, h * .44);
      const daySize = Math.min(small ? 13 : 17, size * .6);
      const inset = Math.min(small ? 10 : 16, w * .1, h * .13);
      const foreground = [0, 1, 4].includes(day) ? ink : '#fffaf0';
      return `<g data-tile="${day}" style="transform:translate(${x}px,${y}px)">
        <rect width="${w}" height="${h}" fill="${pigments[day]}" stroke="${ink}" stroke-width="${line}"/>
        <text style="transform:translate(${inset}px,${inset + daySize}px)" fill="${foreground}" font-size="${daySize}" font-weight="600">${days[day]}</text>
        <text style="transform:translate(${inset}px,${h - inset}px)" fill="${foreground}" font-size="${size}" font-weight="800" letter-spacing="-.05em">${km[day]}</text>
      </g>`;
    }).join('') + '</g>';
}
