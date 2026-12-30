# 包结构

仓库沿用 Vue core 的按职责拆包方式，并参考 Harness 官方的领域分组。目录保持平铺，包名体现领域，避免为了层级改变已安装的包路径。共享库、业务插件和组合插件拥有不同职责。

## 依赖层次

`core` 只包含通用辅助函数，不注册服务、不读取用户配置、不依赖任何业务插件。`ui-compat` 只提供通用 React 控件和浮层辅助，依赖
core。模型来源分类与徽章属于独立的 `client-ui-model-source`，选择模型及确认提示仍由各消费者负责。专业模式插槽声明与实际渲染归
`client-ui-agent-preset`，资料管理和代理界面依赖其声明，不把领域内容放入通用 UI 库。core 的搜索排序不依赖 React
或浏览器，业务代码不反向进入 core。

业务服务定义与实现独立：security-proxy 定义服务，security-proxy-local 提供本地实现，tool-web、tool-bash、tool-pwsh 和
terminal-bash 消费服务。余额、共享费用记录、报表布局和恢复分别属于 balance、spend-limit、costs 与 spend-recovery。API 包负责管理
RPC，Client 包负责呈现。

`preset` 与 `modes` 组合会话能力。`bundle-all` 选择独立 provider，包含 RTK 输出压缩和终端界面，不拥有业务实现。原版配置条目被保留并禁用；configuration
在自己的子作用域中读取原配置并装载扩展实现。移除 bundle 后，原版条目重新生效。

## 费用界面

| 包                     | 负责                                         | 不负责                           |
|------------------------|----------------------------------------------|----------------------------------|
| client-ui-finance-core | 共享插槽、语言字典、图标与范围控件样式       | 费用记录读写、业务控制器         |
| client-ui-balance      | 余额采样控制器、曲线、数值动画、余额设置注册 | 请求限额、费用账单               |
| client-ui-spend-limit  | 限额状态控制器、设置和暂停呈现               | 余额查询、报表布局               |
| client-ui-costs        | 账单索引、费用图表、布局、CSV、会话读数      | 挂载全局余额/限额 RPC            |
| client-ui-finance      | 挂载 RPC、共享设置入口、连接各领域生命周期   | 曲线算法、账单索引、领域组件实现 |

依赖方向为 finance → costs/balance/spend-limit → finance-core/ui-compat/core；costs 的余额曲线和限额状态类型通过对应包的公开导出使用。底层包不依赖
finance。finance-core 的统一字典和插槽保证这些界面组合时使用相同类型；实际注册由 finance 所有。

Host 与 Client 各有 tsconfig。跨包使用包名和公开导出，同包使用带 `.ts`/`.tsx` 的相对导入。共享 UI
库不反向依赖业务消费者；依赖检查会拒绝这种关系。Client 库通过 Harness 的模块依赖声明装载并注册自身样式，不打包另一套
Harness SDK 或 React。core 中不含浏览器或 Node 专属的运行时依赖，可以被客户端构建直接打包。

## 保留的领域组合

模式资料 API 继续共同管理安全、逆向和写作工作区资料：它们共享所有者权限、工作区解析和管理 RPC
生命周期，目前没有独立装载需求。两套知识资料保留各自的检索策略和资源许可；不为了减少相似行数合并业务差异。REA
运行时资源继续独立于分析连接插件，以便按平台提供和校验。

专业模式的会话提示通过原版 `conversation.input.dock` 渲染，再交给模式拥有的 notice 插槽；只展示主会话当前模式，不影响支线对话。

测试与被测领域放在一起。涉及多个领域的组合和原版 profile 生命周期测试保留在组合包或根 tests 中。产物测试直接消费 core、模型来源
UI。

参考：[Vue core packages](https://github.com/vuejs/core/tree/main/packages)、[Harness packages](https://github.com/deepseek-ai/deepseek-harness/tree/master/packages)。

## 字体设置

client-ui-theme 拥有字体配置与代码字体的 CSS 呈现，并通过只读 terminalTypography 服务提供终端字重、连字和 OpenType
特性。client-ui-terminal 作为独立 bundle，通过公开插槽取代默认终端 UI，继续消费官方终端控制器；卸载后恢复默认 UI。两个插件均不修改应用
ASAR 或官方服务实现。

## 文件树图标

client-ui-file-icons 为官方文件树和对话文件交付卡片的公开 DOM 标记提供样式，保持原组件、监听和交互所有权。Catppuccin SVG
与关联表由 postinstall 从官方 Open VSX 发布更新并校验，按版本和摘要保存在包内；构建时离线生成按文件名、复合扩展名和文件夹名匹配的规则，文件界面共用映射，明暗主题分别选择
Latte 与 Mocha。文件标签通过官方标题插槽沿用实时名称，停靠与浮动标题及工作区文件入口复用默认文件夹图标；左侧工作区和输入框上方的工作区选择按钮通过公开 data-icon 标记使用专用根目录图案，保留原版图标容器与开合状态，不依赖容器位置或私有类名。卸载时撤销标题注册与样式，恢复原布局和图标。

## 中文界面

各扩展在自己拥有的字典中维护中文。client-ui-locale-zh 通过官方语言包 API 注册 zh-CN，提供原版界面的中文修订；未覆盖的条目依次回退到
zh 和 en，不替换字典服务或改写原版包。Agent 保留英文，Subagent 使用「子代理」，分析记录使用 Case；模式名称和设置标签保持一致。

插件管理页的组件名称统一使用完整 npm 包名，各语言的元数据标题保持相同；描述只概括功能，与包清单和文档保持一致。client-ui-theme 通过公开的插件详情 DOM 标记隐藏本仓库插件页顶部的整体说明，组件行继续显示功能描述，不修改原版插件管理器。

## 界面密度

client-ui-theme 通过公开 DOM 标记收紧桌面导航、设置控件、菜单、文件卡片和侧栏入口；ui-compat
拥有扩展偏好行与选择器的紧凑尺寸，触屏保留较大的操作空间。代码、终端与会话正文的字号仍使用独立字体配置，不通过页面缩放改变密度。

## 文件导航与资料编辑

client-ui-file-icons 通过文档操作插槽呈现路径层级，目录读取走官方 workspaceFiles API，文件切换与 full view 走 sidebarRight
公共服务；根浮层贡献测量可见菜单和内容区，在拖动结束、尺寸稳定后触发 full
view，保留菜单并为宽度切换提供过渡；每个目录菜单拥有取消生命周期，不改写预览控制器。client-ui-mode-materials
拥有写作资料的宽屏工作区、草稿和未保存确认，仍使用官方 Modal、MarkdownText 和原资料版本检查。

## 会话模式色条

client-ui-agent-preset 通过会话行尾部插槽读取该行的目录投影摘要，色条独立于原行的状态图标、时间、置顶和菜单。标准、渗透测试、逆向与写作沿用
DSHU 色彩；新记录与失败、未知状态保持灰色，不为显示模式而打开或保留历史会话。

可见会话缺少模式摘要时，通过官方 refreshProjections 缓存读取补齐，不创建会话绑定；失败或需要迁移的读取保持灰色，不循环重试。上一轮失败状态由扩展投影从现有
turn/end 日志恢复，不新增会话事件。

## 输入建议

interactions 通过原版 conversation.input.overlay 插槽在空输入框显示灰色的完整下一条消息，通过公开 InputActions 在 Tab 时执行带版本检查的插入。布局跟随输入框字体、宽度和滚动，扩展不写入编辑器节点、不修改原版内核。仅正常回复完成后触发：公开的会话投影从 turn/end 日志恢复完成序号，Host 在发起请求前校验序号、空草稿及空闲状态，Client 每轮只自动请求一次。开始输入或中文组词立即隐藏建议并取消请求，清空草稿也不重新触发。灰色建议不要求输入框聚焦，Tab 仍只插入草稿、不发送。请求上下文、触发序号、取消、失败诊断和实际用量保留在会话日志中。

输入建议使用独立的对话摘要：保留最近三轮用户与助手的可见文本，为最新请求和回复分别分配预算，排除工具执行记录。模型以结构化结果返回完整用户消息或空值，不再生成草稿后缀。输出未正常结束、缺少句末标点、换行或协议不匹配时不展示，不截取第一行；原始输出与过滤原因保留在预测审计中。句末标点是基本协议约束，不能保证语义完整；提示要求无法确定下一步时返回空值。

## 发布安装包

发布脚本按 bundle-all 的运行依赖闭包收集插件，保留各自包名、元数据、许可证和公开入口，将预构建产物作为 bundled npm dependencies 一起交付。合集包含 RTK 与终端界面；Harness 和 React 继续由宿主提供，不打包另一套内核。普通第三方依赖按锁文件版本安装，平台可执行资源仍需单独准备。安装通过原版 dsh plugin add 的 tarball 接口完成。
