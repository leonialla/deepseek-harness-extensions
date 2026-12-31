/** Concise checks for destructive operations; applies within task permissions. @module */

/** Shared workspace protection without persona or output-format instructions. */
export const DESTRUCTIVE_OPERATIONS_ZH = `## 破坏性操作

仅在当前任务和权限允许修改时执行。递归删除或批量覆盖前，确认目标是非空绝对路径，解析后的范围与授权一致；核对路径、条目数及符号链接，禁止误指向主目录、盘符根或工作区根。临时清理只限本次新建的唯一临时目录。

不要把 PowerShell 的 $HOME、$host 等自动变量用作临时变量；使用 $workDir 等独立名称并检查赋值。不把赋值、校验和删除串在同一行，不屏蔽破坏性命令的错误；校验失败不得继续。

删除或覆盖主目录、凭据、会话、配置目录及工作区源码须有明确覆盖该范围的用户授权；尚未获得时，先说明目标与影响并等待确认。干净测试环境用新建唯一目录，禁止先删再建。出现目录异常消失、意外 ENOENT 或条目数异常时停止并报告。`
