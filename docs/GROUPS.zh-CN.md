# 同一项，在哪几组出现？

[拿自己的清单试一遍](https://9963kk.github.io/sayfig/features/#read-groups/exactly-seals-forms) · [先答题再看结论](https://9963kk.github.io/sayfig/features/#evaluation/groups) · [安装包接口](API.zh-CN.md#多组清单) · [实验记录](EXPERIMENTS.zh-CN.md#多组清单)

一项功能同时出现在网页端和桌面端，能不能算「恰好两端」？先去看手机端。第三份清单里多一个「导出」，就能改变答案。

## 把问题放在画面前面

拿一个产品的三份功能清单来试。这里仅对照所给的文字，空白处可能是没写，也可能是尚未支持。

| 网页端 | 桌面端 | 手机端 |
| --- | --- | --- |
| 搜索、同步、导出、批注、外链预览 | 搜索、同步、导出、离线阅读、快捷键 | 搜索、同步、批注、离线阅读、拍照识别 |

| 提问 | 做哪一步判断 | 从原文能确定的答案 |
| --- | --- | --- |
| [三端共有](https://9963kk.github.io/sayfig/features/#read-groups/allgroups-weave-forms) | 三列都列出 | 搜索、同步 |
| [恰好两端](https://9963kk.github.io/sayfig/features/#read-groups/exactly-seals-forms) | 只数出现的组数，恰好为二 | 导出、批注、离线阅读 |
| [至少两端](https://9963kk.github.io/sayfig/features/#read-groups/exactly-seals-pair) | 两组和三组都算 | 上一行的三项，再加搜索和同步 |
| [网页与桌面共有](https://9963kk.github.io/sayfig/features/#read-groups/together-weave-i12-forms) | 前两列都列出，手机端不限 | 搜索、同步、导出 |
| [仅网页和桌面列出](https://9963kk.github.io/sayfig/features/#read-groups/onlyin-weave-i12-forms) | 前两列都列出，第三列未列出 | 导出 |
| [桌面列出、网页未列出](https://9963kk.github.io/sayfig/features/#read-groups/except-weave-i2x1-forms) | 在桌面一侧找差异，手机端不限 | 离线阅读、快捷键 |
| [网页和桌面有哪些不同](https://9963kk.github.io/sayfig/features/#read-groups/pairdifference-weave-i12-forms) | 在两边各找一遍，保留方向 | 网页多列出批注、外链预览。桌面多列出离线阅读、快捷键 |
| [查「批注」的归属](https://9963kk.github.io/sayfig/features/#read-groups/member-weave-m3-forms) | 找到同一个名称，回原文看位置 | 网页端第 4 项、手机端第 3 项 |
| [逐项看归属](https://9963kk.github.io/sayfig/features/#read-groups/membership-weave-forms) | 逐行对应所有清单，不先选一个名称 | 2 项在三端出现，3 项在两端出现，3 项只在一端出现 |

三份清单一共写了 15 项，去重后有 8 个名称，恰好形成 7 种不同的归属组合。「搜索」和「同步」总是一起出现。按名称排时需要两行，按归属排时它们可以共用一枚花印。

## 数实心花瓣，或沿着一根线找

[![左图的三枚双瓣花印和右图的三行双结，都指向导出、批注和离线阅读。](group-guide.png)](https://9963kk.github.io/sayfig/features/#read-groups/exactly-seals-forms)

**套色花印**把一个位置留给一份清单。图例先示范每组对应的方向，接着按实心花瓣的片数分行。两瓣的印记都在中间一行。想查「恰好两组」时，可以先找形状，再读名称。名称有多少个，花印就算同样大也能成立，因为每枚印记表达的是一种归属组合。

这个设计取材于几何抽象中的圆形构成。MoMA 对 Sophie Taeuber-Arp 的[《圆形画》](https://www.moma.org/audio/playlist/318/4125)介绍了圆规和直尺参与构图的过程。在这里，旋转角度用来区分组别。若图标只有一个圆，或者只随数值放大缩小，读者就无法分辨「网页和桌面」与「网页和手机」。

**经纬织谱**把每组固定在一列，每个名称沿一条横线展开。交点打结表示列出，空心表示这份清单没有列出。沿「导出」向右看，两个结之后是一个空心点。点击名称或按 Enter，可同时查看各份原文里的位置，按 Esc 收起。

我们借用了 [Anni Albers 织物中的经纬组织](https://www.nga.gov/stories/articles/who-anni-albers-8-things-know)。横线从名称通往各组，纵线让读者顺着同一组往下找。即使去掉颜色，也可以通过交点读出归属。长名称、五六组或很多组合优先试织谱，省去来回找角度的步骤。

## 对比两组时，第三组能改变答案吗？

[![左图不检查手机端，右图要求手机端未列出。前两列一模一样，第三列的查找条件决定哪些名称入选。](group-scope.png)](https://9963kk.github.io/sayfig/features/#read-groups/together-weave-i12-pair)

先看手机端的列头。左图标着「不限」，不用看这一列就能选出搜索、同步和导出。右图的虚线框标着「未列」，要再核对手机端。搜索和同步都有织结，只有导出留了空心。两张图使用相同的清单、顺序和颜色，只改查找条件。

[![只对比网页端和桌面端。批注同时属于手机端，仍是网页相对桌面多列出的一项。](group-difference.png)](https://9963kk.github.io/sayfig/features/#read-groups/pairdifference-weave-i12-forms)

打开「指定组别」，选中网页端和桌面端，试着切换「同时列出」「仅这些组」「对比差异」。在两组差异里，淡黄色标出参与比较的两组。沿着「批注」这一行会看到两个结，其中一个在手机端。比较网页和桌面时，只看这两列各自有没有结。

再把「导出」加入手机端。它从两瓣移入三瓣，织谱里只需为这个名称在手机端多打一个结。此时「恰好两端」少掉一项，「至少两端」不变，「仅网页和桌面」变空，两端之间的双向差异也不变。试着在对话中继续问「导出属于哪些组？」。

## 哪些组可以画在另一个组里面？

[![左图基础版在编辑版之内，编辑版和审阅版并列放在团队版中。右图可以逐列核对这个关系。](group-inclusion.png)](https://9963kk.github.io/sayfig/features/#read-groups/check-containment-nest-forms)

**嵌套色块**回答组与组的包含关系。找到最里面的「检索」，沿边界向外数，它依次属于基础版、编辑版和团队版。审阅版在另一侧，和编辑版没有同名项。每个名称只印在最内层一次。同样的名单共用一条边界，组名之间用等号连接。面积只给文字留空间。

围合表达子集沿用[欧拉图的约定](https://cris.brighton.ac.uk/ws/portalfiles/portal/5937813/Mohanad_Alqadah_PhD_thesis_2018.pdf#page=40)，相邻色面的安排参考 Josef Albers 的[《向方形致敬》系列](https://www.moma.org/momaorg/shared/pdfs/docs/publication_pdf/3160/Paley_PREVIEW.pdf#page=8)。只有确实存在严格包含，且任意两组都没有部分交叉时，才提供这个选项。

把[编辑版设为参照](https://9963kk.github.io/sayfig/features/#read-groups/check-subsetof-nest-i2-pair)。往里找，它完整包含基础版。往外找，团队版完整包含它。方框始终标在编辑版上，问题换了，下划线就移到另一层。如果两个版本的清单完全相同，查询两种方向时都计入另一版。

回到[包含关系总览](https://9963kk.github.io/sayfig/features/#read-groups/check-containment-nest-forms)，点击「在图上试」，给审阅版加一项「批注」。现在编辑版与审阅版既有共同项，也各有独有项。把审阅版套进去会多算「共享空间」，继续摆在外面又漏掉「批注」。此时保留全部记录，切回织谱。撤销后可恢复嵌套。

## 选择依据与待验证的假设

集合越多，可出现的非空组合就越多。三组有 7 种，六组有 63 种。有关扩展到更多组的困难，可以看 [UpSet 对交集的矩阵表示](https://upset.app/)。我们还借鉴了[按组数和指定组合分别聚合](https://vdl.sci.utah.edu/upset2/docs/upset2-features/aggregation/)的思路，保留每个名称在原文中的位置。对话里常见的是「具体少了哪一项」，单给交集数量无法复核名称。

[Visualizing Sets 的对照试验](https://research.brighton.ac.uk/files/352795/diagrams2014%20Visualizing%20DataREVISED.pdf)在其试题中发现不同图法的读图时间和错误率有差异。那项试验没有测过这里的三种画面。下表是当前默认推荐的假设，读者可以切换到其他符合条件的画法。

| 读者要做的判断 | 先试的画面 | 需要观察的代价 |
| --- | --- | --- |
| 查具体归属或指定两边的差异 | 经纬织谱 | 行多时，读者能否沿同一行一路看到最后 |
| 数组数、找独有项，或很多名称有同一组合 | 套色花印 | 花瓣数容易数时，读者是否仍会认错对应的组 |
| 核对一组是否包含另一组 | 满足包含条件时用嵌套色块，否则用织谱 | 是否有人把色块面积误读为功能多少 |

实际规则还会检查名称长度、清单数量和组合密度。超过 4 组、超过 9 种组合或项目名称超过 8 个字符时，按名称和组数查找先用织谱。短清单问「全部共有」或「看差异」时，组合数不超过名称数的一半才优先用花印。这些阈值均可根据[试读结果](EVALUATION.zh-CN.md#多组清单)修订。

**当前边界**　支持 3–6 份带标题的清单，每份 1–12 个名称。按原文精确匹配，异名同物和同名不同人需要先核实。两份清单使用[两组对照](READING.zh-CN.md#一项对应两个位置)。材料不全、名称含糊或要求判断真实权限时，保留原文或追问。流式过程中只把完整清单画出来，全部提交之后才标出命中项并给结论。

**复现**　在源码目录运行 `npm ci`、`npm run build` 和 `node examples/render-groups.mjs docs`，使用浏览器直接绘制上面三组图片。可通过 `CHROME_PATH` 指定 Chromium。图片使用功能清单里的同一批记录和打包后的组件。
