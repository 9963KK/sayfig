# 一起改进 Sayfig

欢迎从一项可以复现的任务开始。比如「把周六的 28 拆成两个片段，先到的 2 不应该改变里程」，或者「在 360 像素宽的窗口里，图注挡住了最后一个点」。

先看[迭代流程](docs/ITERATION.zh-CN.md)。从能在独立项目里复现的问题开始。在仓库运行 `npm run check:package` 可以把真实安装包放进一个空项目，核对公开接口、类型、实时绘图与下载。

## 本地验证

项目使用 Node.js 22。在根目录运行 `npm ci` 和 `npm test`。测试会编译 TypeScript、构建演示并启动本地 Chromium。浏览器位于其他位置时可以运行 `CHROME_PATH=/path/to/chrome npm test`。

只改解析或计算时，先跑 `npm run test:node`，它不启动浏览器。只看页面时跑 `npm run test:browser`。两条命令都会先构建，再按文件名找测试。需要浏览器的测试命名为 `*.browser.test.mjs`，其余用 `*.test.mjs`，新增文件不用另外登记。推送到 main 后，Pages 与单独的浏览器工作流继续运行。Release 工作流在 PR 和版本标签上另跑完整验证；只有版本标签可以发布。

测试、检查脚本和示例都通过 `scripts/browser.mjs` 启动浏览器。使用 snap 版 Chromium 时，配置目录、临时文件和下载放在 `~/snap/chromium/common` 下新建的目录里，关闭浏览器时一并删除，不会堆积在 `/tmp`。

- 组件和校验逻辑在 `src/`。三个公开入口分别为 `src/index.ts`、`src/chat.ts` 和 `src/element.ts`。
- `demo/art/` 是自定义绘制示例。调整示例后运行 `npm run demo`，打开 `demo/sayfig.html`。生成的 HTML 由模板和脚本构建，修改源文件即可。
- 功能清单的说明和预览数据在 `demo/catalog/data.mjs`。运行 `npm run demo` 会同时生成 `demo/features.html` 和 `docs/FEATURES.zh-CN.md`。新增组件时，请提供可以通过严格校验的示例。
- 对话中的功能清单与 `/features/` 共用 `demo/catalog/controller.mjs`。四项体验通过 `demo/catalog/series.mjs` 同步记录。修改时可检查从草稿打开清单、改数、保留新一轮、撤销和重开历史，也请验证旧示例链接的定位。
- 01 号圆弧 S 的源文件在 `brand/assets/`。更新后执行 `npm run demo`，再检查封面和离线页面。

## 提交问题或改动

请附上最小的 JSON 片段、分片顺序、复现步骤、期望结果和实际结果。移除密钥、个人记录和内部地址。排版问题请附上窗口宽度和截图。

新增图形时，说明用户想从数据中读出什么、图形与数值的对应关系，以及数据缺失时会显示什么。向组件输入不完整、已收齐、被撤回的三种数据，检查预览和最终快照是否符合预期。修改公共 API 时，同时更新说明和回归测试。

## 接下来值得做的事

从[探索总览与实验记录](docs/EXPERIMENTS.zh-CN.md)挑一项判断，写下原文、正确答案和最容易误读的地方。

1. **核对来源。** [不同来源的说法](https://9963kk.github.io/sayfig/features/#read-sources/agreement-register-forms)已经可以并排看。下一步可试带时区和年份的日期，先标出哪些写法无法安全比较。
2. **测试新构图。** 在[多组清单](docs/GROUPS.zh-CN.md)中，固定名称与问题，增加相似的组合，检查读者是否认错花瓣方向或串行读错织结。附上去掉结论后的图和读者原话。
3. **验证效果。** 用同一问题比较原文和两种画法，分别记录读者的首次判断和画面偏好。用新材料复查，注明尚未测试的场景。

## 发布前

核对版本号、变更记录、许可证和素材来源。用干净目录验证 `npm ci`、`npm test` 和 `npm pack --dry-run`。检查归档中的文件清单，确保示例不需要个人模型服务。当前项目还没有选定项目许可证。

每次更新都发一个版本。把 `package.json` 的版本号和 `CHANGELOG.md` 里对应的一节改好，推送到 main，等 GitHub 上的测试和发布都通过。再推送名为 `v` 加版本号的标签，例如 `v0.5.0-rc.4`。发布工作流只接受 main 上已存在的精确版本提交，核对标签、版本和锁文件，跑完整测试、独立安装包验证、离线评估，并把验收的同一份压缩包和校验值发布到 GitHub Release。版本号带连字符时标为预发布。不会自动递增版本或推送标签。

### npm 自动发布（Trusted Publishing）

GitHub Release 与 Pages 已自动发布。npm 任务只有在维护者确认启用、仓库变量 `SAYFIG_NPM_PUBLISH_ENABLED=true` 且该版本的 GitHub Release 成功后才运行。它使用同一份验收通过的压缩包与 SHA-256、OIDC 临时凭据，不需要 `NPM_TOKEN`。候选版本使用 `next`，正式版本使用 `latest`；不要重用版本号或强制移动标签。PR 不会发布。

如果 npm 包还不存在，首先由包的维护者确认名称、项目许可证和公开发布授权，使用本人 npm 登录及 2FA 交互，把已验证的现有版本压缩包首次发布到 registry。例如候选版本：`npm publish /path/to/verified/sayfig-0.5.0-rc.4.tgz --access public --tag next --ignore-scripts --registry=https://registry.npmjs.org/`。以 npm registry 的包版本及完整性核对结果为准；不要重复发布相同版本，也不要为此重打已存在的 GitHub 标签。

首次发布成功后，在准备好**下一个新版本**时进入 npm 包的 Settings → Trusted Publisher，选择 GitHub Actions，填写用户 `9963KK`、仓库 `sayfig`、工作流 `release.yml`，允许直接发布（无需指定 GitHub Environment）。npm 要求包已存在，而且新绑定需要在 2 天内成功进行首次 OIDC 发布，因此没有新版本时不要提前开启绑定。绑定和公开发布权限核实后，维护者可设置上述仓库变量，再按正常方式推送新标签。不设长期 npm token。官方说明：[Trusted Publishing](https://docs.npmjs.com/trusted-publishers/)。

## 在线对话与发布

`demo/chat/` 包含对话界面，共用画法位于 `src/chat/`。运行 `npm run pages` 会在 `_site/` 下生成对话主页、功能清单、独立消息示例和信息理解示例。GitHub Actions 在 main 分支收到推送后构建并发布这些页面。

`server/chat.mjs` 是独立部署的对话服务，使用 Node.js 22.13 或更新的 22.x 版本。服务器通过环境变量读取 `MODEL_BASE_URL`、`MODEL_NAME`、`MODEL_API_KEY`、`STATE_DIRECTORY` 和 `WEB_ORIGIN`。不要在静态文件或构建参数里放模型密钥。自建时将 `demo/chat/page.mjs` 的接口地址和展示的模型名改成自己的配置，设置对应站点的来源。

服务仅监听本机。反向代理只应信任来自本机 Cloudflare Tunnel 的 `CF-Connecting-IP`，直接访问的客户端不能自行指定访客地址。每天按上海时间重置，每个 IP 可发起 10 次生成，全站 100 次。请求发往模型前记一次，取消和上游失败不会返还次数。切换已生成图表的画法无需调用模型。

浏览器最多保存 25 段对话，访客可以自行删除。每次请求包括当前问题、附件文字及最近最多六轮的部分上下文。代理不保存对话内容，计数保存在服务器状态目录的 SQLite 数据库中。更新服务端代码需要单独更新服务。
