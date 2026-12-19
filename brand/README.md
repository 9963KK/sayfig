# Sayfig 说画

![Sayfig 说画](assets/cover.svg)

「说画」和「说话」同音。模型说到哪儿，画布就画到哪儿。Say 代表表达，Fig. 借用出版物里的插图编号。

项目使用 **01 号圆弧 S**。红蓝两个弧形构成上半部，中间的黄色斜块连接绿黑两段下弧。五个独立形状以 `data-piece` 标注，在 [动态字标](assets/S-01-motion.svg) 中依次拼合。启用减少动态效果时直接显示完整字标。

| 场景 | 浅色底 | 深色底 |
| --- | --- | --- |
| 头像或小图标 | [S](assets/S-01-symbol.svg) · [PNG](assets/S-01-symbol.png) | [S](assets/S-01-symbol-dark.svg) |
| 英文横排 | [Sayfig](assets/S-01-word.svg) | [Sayfig](assets/S-01-word-dark.svg) |
| 中英并排 | [Sayfig 说画](assets/S-01-both.svg) | [Sayfig 说画](assets/S-01-both-dark.svg) |

`assets/S-01-*.svg` 是可编辑的矢量源文件。运行 `npm run build:brand` 可重建自适应明暗背景的 [favicon](assets/favicon.svg) 和 README 封面。更新图标形状时同步导出头像 PNG 和对应的深浅、动态版本。

中文字形来自 Noto Sans SC，已转为路径。[字体许可文本](NotoSansSC-OFL.txt) 适用于该字体。
