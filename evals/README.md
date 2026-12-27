# Sayfig 评测集

评测集回答一个问题：换一种写法、换一组数据、换一个模型之后，包还能不能给读者正确的画面。它和 `tests/` 的分工不同。测试保证已经写好的行为不被改坏，全部通过才算过。评测集描述读者和接入方需要什么，允许有还没做到的用例，看的是各个维度上的比例和变化。

评测的对象是构建好的 npm 包，也就是 `dist/index.js` 导出的函数。示例网站和 `server/` 不是评测对象。

## 现有套件

| 套件 | 层 | 回答什么 |
| --- | --- | --- |
| `numeric-forms` | 离线 | 一组数无论怎么写，包读到的是不是原样的记录，读不准时是否干净地拒绝 |
| `numeric-questions` | 离线 | 同一组数换个问法，图形、计算和标出的项目是否对得上问题 |
| `structure` | 离线 | 步骤、分支、层级和关系是否按原话连线，追问和修改是否不丢不添 |
| `reading-prose` | 离线 | 日程、短文、发言、选项、方位和更正这六类原文，读法是否回答了问题 |
| `reading-sets` | 离线 | 清单、多组名单、人数比率和多来源说法，归属、比率和冲突算得对不对 |
| `model-reply` | 离线 | 模型发来一页格式正确的回复，读者最后看到的对不对，模型改了读者的材料时有没有提醒 |
| `output-contract` | 离线 | 模型的输出不规范时，包是给出可以安全绘制的页面，还是给出能照着改的错误 |
| `lookup` | 离线 | 查天气这类实况问题在包里的处理 |
| `live-everyday` | 在线 | 读者没有自带数据的日常提问，最后该看到卡片、图、步骤、文字还是反问 |
| `live-data` | 在线 | 读者自带数据、清单或关系时，真实模型在场，读者看到的是不是自己的材料 |

## 两层

| 层 | 目录 | 运行 | 回答什么 |
| --- | --- | --- | --- |
| 离线 | `evals/cases/` | `node evals/run.mjs`，不需要模型、网络、浏览器或密钥 | 给定提问、数据或模型回复，包的判断对不对 |
| 在线 | `evals/live/` | `node evals/live.mjs`，需要模型配置，手动运行 | 真实模型接上包之后，读者最后看到的是不是该看到的 |

离线层是确定的，同一份包每次结果相同，可以放进持续集成。在线层有随机性并且花钱，每个场景重复若干次，看通过率。

## 运行

```sh
npm run build                      # 评测读取 dist/，改了源码要先构建
node evals/run.mjs                 # 全部离线用例
node evals/run.mjs --suite lookup  # 只跑一个套件，可重复传入
node evals/run.mjs --id weather    # 只跑 id 里含这段文字的用例
node evals/run.mjs --gaps          # 同时列出已知缺口的实际结果
node evals/run.mjs --lint          # 只检查离线和在线用例的写法
node evals/run.mjs --json          # 机器可读的汇总
```

每个用例有五种结果。

- **pass**：期望成立。
- **gap**：期望不成立，用例带有 `gap` 说明。这是已知缺口，不算失败。
- **closed**：带 `gap` 的用例现在成立了。删掉它的 `gap`，它就成为普通用例。加 `--strict` 时按失败处理。
- **regression**：期望不成立，也没有 `gap`。命令以非零状态退出。
- **写法有误**：用例没有运行，命令以非零状态退出。

## 用例放在哪里

每个套件一个目录，目录名就是套件名。目录里可以有多个 `.jsonl` 文件，按主题分开。每行一个用例，是一个完整的 JSON 对象。

## 离线用例

```json
{"id":"lookup/weather-prose-no-request","tags":["topic:weather","reply:prose","lang:zh"],"fn":"understand","args":[{"question":"今天杭州天气如何","answer":"今天小雨，体感偏冷。"}],"expect":[{"path":"action","equals":"text"}],"why":"读者只是查天气，回答里没有可核对的数值，不应该被要求补充名称、数值和单位。"}
```

| 字段 | 说明 |
| --- | --- |
| `id` | `套件名/短名`，只用小写字母、数字和连字符，全局唯一 |
| `tags` | 至少两个 `键:值`，每个键只出现一次。汇总按键统计覆盖面 |
| `fn`、`args` | 调用包的一个公开导出，`args` 是参数数组 |
| `steps` | 需要连续几步时代替 `fn` 和 `args`，见下 |
| `expect` | 断言数组，全部成立才算通过 |
| `why` | 读者或接入方在这里需要什么。写需求，不要写「当前返回某某」 |
| `gap` | 可选。包现在做不到时，写清现在返回什么、差在哪里 |

只能调用 `dist/index.js` 的公开导出。接入方拿不到内部模块，评测也不碰。

### 断言

每条断言有一个 `path` 和一个比较方式。结果先转成 JSON 再比较，所以函数和值为 `undefined` 的字段不存在。

`path` 的写法：`action`、`block.items[0].label`、`block.items[-1].value`、`block.items[*].value`（对数组每一项取值，得到数组）、`block.items.length`、空字符串表示结果本身。

| 比较方式 | 成立条件 |
| --- | --- |
| `equals` | 深度相等。对象的键不分先后，数组的顺序要一致 |
| `members` | 是数组，元素与给定数组相同，顺序不限 |
| `in` | 等于数组里的某一个 |
| `matches` | 是字符串并匹配这个正则 |
| `includes` | 字符串包含子串，或数组里有相等的一项 |
| `exists` | `true` 表示不是 `null` 也不是缺失，`false` 相反 |
| `type` | `string`、`number`、`boolean`、`array`、`object`、`null`、`undefined` |
| `min`、`max` | 是数字并且不小于、不大于 |
| `approx` | 是数字并且与给定值相差不超过 `tolerance`，默认要求相等 |

任何断言都可以加 `"not":true` 取反。路径上什么都没有时，取反的断言也成立。例如「不能选中第 0 行」在根本没有画图时也算满足。

需要「二者有其一」时用 `any`，里面放一组断言，至少一条成立就算成立：

```json
{"any":[{"path":"final.text","matches":"8\\s*°C"},{"path":"final.series.items[*].value","includes":8}]}
```

`any` 里的一项可以是 `{"all":[…]}`，表示这一组断言要同时成立。

带 `gap` 的用例整体按已知缺口处理，它的其他断言即使退步也看不出来。一个行为里有对有错时拆成两条用例：一条保护对的部分，一条带 `gap` 描述错的部分。

函数抛出异常时，结果是 `{"$error":{"name":…,"message":…}}`。没有断言提到 `$error` 时，抛出异常算不通过。

断言只写读者或接入方会依赖的部分。例如图形类型、项目数、数值和单位、是否追问。不要把整段说明文字写成 `equals`，措辞改一个字不应该让用例失败。

### 连续几步

```json
{"id":"structure/edit-rename-keeps-links","tags":["kind:flow","edit:rename"],"steps":[{"fn":"understand","args":[{"question":"投稿→初审→付印，画流程图"}],"as":"first"},{"fn":"planStructureEdit","args":[{"$":"first.block"},"把初审改名为一审"],"as":"edit"}],"expect":[{"path":"first.action","equals":"render"},{"path":"edit.action","equals":"apply"}],"why":"改一个节点的名字，其余连接应当原样保留。"}
```

每一步用 `fn` 调用导出函数，用 `new` 构造导出的类，或用 `method` 调用前面某一步结果上的方法，例如 `"method":"tool.run"`。每一步必须用 `as` 起名。参数里 `{"$":"first.block"}` 代表前面那一步结果里的值。断言的 `path` 以步骤名开头。某一步抛出异常后不再继续，异常记在 `$error`，其中 `step` 是出错的步骤名。

## 在线场景

```json
{"id":"live-everyday/weather-today-city","tags":["topic:weather","need:card","turns:1"],"question":"今天杭州天气如何","search":true,"expect":[{"path":"reply.valid","equals":true},{"path":"final.types","includes":"stats"}],"why":"查当天天气是最常见的实况问题，关键数值应该出现在卡片上，而不是只在一段文字里。"}
```

| 字段 | 说明 |
| --- | --- |
| `question`、`expect` | 单轮场景 |
| `turns` | 多轮场景，`[{question, expect, search?}]`，上一轮的真实回复作为下一轮的历史 |
| `history` | 可选，开场前已有的对话，`[{q, a}]`，`a` 是读者当时看到的页面对象，最多六轮。可以和 `turns` 一起用 |
| `search` | 是否允许联网，默认不允许 |
| `repeats` | 重复次数，1 到 10，默认由命令行决定 |
| `minPassRate` | 这个场景算通过所需的比例，默认 0.8。重复 3 次时相当于要求 3 次全过 |
| `id`、`tags`、`why`、`gap` | 与离线用例相同 |

在线场景的断言用同一套写法，`path` 以下面四个名字之一开头。

| 路径 | 内容 |
| --- | --- |
| `reply.valid` | 模型发来的页面是否通过严格校验 |
| `reply.errors` | 校验错误列表 |
| `reply.format` | `json`、`prose` 或 `invalid`。模型写了普通文字而被包成文字块时是 `prose`，回复不完整或无法解析时是 `invalid` |
| `reply.types`、`reply.blocks`、`reply.text` | 模型发来的各块类型、各块内容、全部文字块连起来的文字 |
| `final.types`、`final.blocks`、`final.text` | 经过 `planAnswer` 之后读者看到的页面 |
| `final.visual` | 读者看到的第一个图形块，没有时为 `null`。`text`、`heading`、`callout`、`quote`、`actions` 不算图形 |
| `final.series` | 读者看到的第一个带数值 `items` 的块，没有时为 `null` |
| `final.links` | 读者看到的第一张结构图里的连线，`[{from, to, label?}]`，用节点名称表示。没有结构图时为 `null` |
| `final.action`、`final.intent`、`final.reason`、`final.notice` | `planAnswer` 的判断、给出的理由和给读者的提示 |
| `searched`、`sources` | 这一轮是否联网，以及来源条数 |

在线场景写的是读者最后应该看到什么，不规定模型用哪种提示词接入。同一批场景可以用来比较不同的接入方式和不同的模型。

## 运行在线场景

```sh
export MODEL_BASE_URL=… MODEL_NAME=… MODEL_API_KEY=…    # 与对话服务相同的三个变量
node evals/live.mjs --suite live-everyday --limit 10     # 先小批量试
node evals/live.mjs --suite live-everyday --repeats 3 --yes
node evals/live.mjs --replay evals/results/<文件>.json    # 不调用模型，用保存的回复重新评分
```

每次调用都花钱，也占用服务商的限流额度。运行前会先报出调用次数，超过 30 次需要加 `--yes`。两次调用之间默认间隔 3 秒，用 `--pace` 调整。服务端限流或超时不算模型的错，会等待后重试两次，仍然失败的记为服务错误，不计入通过率。

| 参数 | 说明 |
| --- | --- |
| `--profile` | 接入方式，默认 `chat`。对应 `evals/profiles/` 下的一个文件 |
| `--search` | `case` 按场景的 `search` 字段。`always` 让没写的场景也允许联网，写明 `false` 的仍不联网，与示例对话的默认行为一致。`never` 全部不联网 |
| `--repeats` | 每个场景重复几次，默认 3，场景自己写了 `repeats` 时以场景为准 |
| `--out` | 结果文件。默认写到 `evals/results/`，这个目录不进版本库 |
| `--resume` | 接着一个没跑完的结果文件继续。每次调用后都会保存，中断不会丢失已有的回复。上次因服务错误没有结果的会重跑 |

结果文件保存模型每一次的原始回复、模型名和时间，不保存密钥和地址。回放时按当前的包和当前的场景期望重新评分。所以改了 `planAnswer` 之后，可以用同一批回复看结果有没有变好，不必再调用一次模型。

`evals/profiles/chat.mjs` 是示例对话的接入方式，使用 `server/` 里的提示词。要评测另一份提示词或工具调用，在这个目录加一个文件，导出 `ask({question, history, search}, env, signal)` 和 `isInfra(error)`。场景本身不用改。

## 什么时候跑哪一层

1. **每次改包**：构建后跑离线层。不能有 regression。出现 closed 就删掉对应的 `gap`。改动带来新行为时补用例。
2. **改了给模型的内容**（提示词、工具说明、组件的 `usage`）：改之前和改之后各跑一次在线层，场景和重复次数相同，比较各个标签的通过率。
3. **发布前**：跑一次完整的在线层，把结果文件留作这一版的基线。
4. **线上发现问题**：先把它写成用例。读者看到了不该看到的画面，就把当时的提问写成在线场景。问题出在包对某个回复的处理上，就把那次回复写成离线用例。用例先失败，修好之后通过。
5. **在线层出现失败**：用回放确认是模型没按约定输出，还是包处理得不对。属于后者的，把那次回复沉淀成离线用例。

## 期望从哪里来

期望来自读者和接入方的需要，以及文档写明的约定，不来自包当前的输出。写完用例要跑一遍。结果和期望不一致时分三种情况处理。

1. 文档或源码注释写明现在的行为是有意的。改期望，并在 `why` 里说明依据。
2. 现在的行为对读者不利，或和文档不符。保留期望，加 `gap` 写清现在返回什么。
3. 拿不准。保留期望，加 `gap`，并在 `gap` 开头写「待定：」。

下面几项是有意的设计，不要当成缺口。

- 一组记录里有一行缺失或写法有歧义时，整组都不画，不会只画读得懂的那几行。
- 模型输出的 JSON 前后有说明文字或代码围栏时拒收。
- 文字块只支持链接、加粗、行内代码、列表和 `#` 标题这几种 Markdown。
- 不替读者补数、估算或把区间取中点。

## 标签

标签用来回答「哪个维度薄弱」。每个套件自己定键，但同一个意思只用一个键。常用的键：

- `lang`：`zh`、`en`、`mixed`、`zh-hant`
- `form`：数据的写法，例如 `sentence`、`list`、`table-pipe`、`table-tab`、`csv`、`range`
- `ask`：读者要看什么，例如 `trend`、`compare`、`share`、`text`
- `boundary`：边界类型，例如 `missing`、`duplicate`、`limit-max`、`mixed-unit`、`negative`
- `topic`：题材，例如 `weather`、`sales`、`schedule`
