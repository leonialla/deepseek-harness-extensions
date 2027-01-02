# client-ui-file-icons

提供 Catppuccin 文件图标与文件树导航。

为官方文件树提供 VS Code 风格的展开箭头、16px 图标、独立名称列、24px 行高和逐层 12px 缩进。使用 Catppuccin Icons 的完整文件名、复合扩展名和文件夹关联表；浅色使用 Latte，深色使用 Mocha，展开文件夹使用对应的打开图标。

插件通过官方 0.4.0-rc.2 文件树的 data-files-entry、data-files-path 和 aria-expanded 标记提供样式，不替换文件控制器、目录监听、打开操作或右键菜单。移除插件后恢复官方布局与图标。

文件名关联优先于扩展名，较长的复合扩展名优先于通用扩展名，未知类型使用默认图标。对话中的文件交付卡片通过 data-presented-file 和预览按钮的完整路径复用同一关联表及明暗主题，保留原有卡片布局、预览、打开操作、右键菜单和焦点提示。文件名规则同时识别 POSIX 与 Windows 路径。

左侧工作区列表和输入框上方的工作区选择按钮，通过公开的 data-row-key、data-composer-seat 与 data-icon 标记复用 Catppuccin 专用根目录图标，不依赖图标容器的位置或私有类名。沿用原版关闭与打开图标的切换状态，hover 时仍保留文件夹图标，点击及键盘折叠、展开和拖动沿用原行为。

侧栏的「文件」标签通过官方 sidebar.right.pane.tab.title 插槽显示同一套 Catppuccin 文件夹图标，停靠标签和浮动窗口标题共用组件；打开文件的标签也按文件名复用 Catppuccin 关联图标，沿用原标签的实时名称。「工作区文件」入口也使用同款图标；关闭、切换、拖动、右键菜单及打开文件的行为仍由官方组件管理。

图标离线打包，不在运行时访问外部服务；生成规则只作用于文件树行、文件交付卡片、文件标签和工作区文件入口，不给整个应用附加图标变量。卸载插件后恢复原版图标和标题注册。

资源来自 [Catppuccin Icons](https://github.com/catppuccin/vscode-icons) 的官方 Open VSX 发布，按 MIT 许可保留在 assets 中。根 `pnpm install` 的 postinstall 查询最新稳定版本，校验发布方、下载地址和官方 SHA-256，只提取 SVG、关联表和许可，不执行 VS Code 扩展代码。验证通过后选择新的资源目录并生成样式；下载或验证失败会使安装失败。版本、摘要和每个文件的校验值记录在 assets/current.json 及对应版本目录的 source.json 中。

`DSH_ICONSET_OFFLINE=1 pnpm install --offline` 明确使用并校验本地资源，不访问更新服务；初始离线资源是 1.26.0，许可与清单摘要见 NOTICE、assets/LICENSE.catppuccin.txt 和 assets/source.json。正常构建不会联网，运行 `pnpm check` 后再通过 `pnpm install:local desktop` 应用到官方版。

SDK peer 与第三方依赖以 [package.json](package.json) 为准。安装和检查命令见[根 README](../../README.md)。

文件预览顶部通过官方文档操作插槽显示紧凑的面包屑。每个路径层级都可打开目录树并逐层展开，点击文件替换当前文件标签；目录按需通过官方授权 API 读取，关闭时取消请求，空目录、失败重试和截断均有提示，菜单复用同一套 Catppuccin 图标。

full view 保留左侧菜单，并在内容区顶部提供并列的「对话」「工作区」标签。切换时通过原版面板命令显示已有内容，保留会话草稿、文件、浏览器、终端及其标签状态；退出后恢复原版并排布局。收起菜单后随可用空间扩展，窗口尺寸变化和拖动期间不播放宽度过渡，减少动态尺寸下的追赶。进入与退出使用同一段宽度过渡，系统减少动态效果时直接切换。

自动 full view 根据预览实际宽度、用户请求的拖动宽度和扣除左侧菜单后的可用宽度判断：达到 `autoFullViewWidth`（默认 900px）或内容区的 `autoFullViewRatio`（默认 0.72）时（包含对话最小宽度导致预览被夹紧的情况），等拖动结束并稳定 `autoFullViewDelayMs`（默认 180ms）后进入。设宽度为 0 可关闭自动进入。手动退出后，须先缩窄超过 `autoFullViewHysteresis`（默认 48px）再重新跨过阈值才会再次触发；文件树（包括空目录）、文本预览、终端、浏览器及其他可停靠标签均可自动进入；隐藏或浮动面板不自动进入。`fullViewTransitionMs` 默认 220ms；所有选项均可在 profile 中配置。

构建时按相同图案分组匹配条件，以 `:is()` 合并公共选择器，保留文件名、复合扩展名与展开目录的层级优先级。图案与关联表继续来自原许可资源，运行时不扫描或改写文件树。
