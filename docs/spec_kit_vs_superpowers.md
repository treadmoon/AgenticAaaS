# 终极联合：Spec-Kit 与 Superpowers 构建全自动工厂

如果你想打造一个“坚不可摧”的智能体驱动开发（Agentic-Driven Development）体系，仅仅依靠单一的提示词是不够的。`spec-kit` 和 `superpowers` 是当今开源社区中最闪耀的两个解法。有趣的是，**它们并不冲突，反而互为表里**。

## 1. 它们是如何完美搭配的？

可以用一家大型软件公司的架构来比喻它们的关系：

| 工具名称 | 扮演角色 | 核心职责与分工 |
| :--- | :--- | :--- |
| **`spec-kit`** | **产品经理 + 架构师** | **管战略与生命周期。** 负责做立项、收集需求、制定宪法红线、输出系统结构方案设计文档。它确保项目**做正确的事**。 |
| **`superpowers`** | **严苛的基层 CTO + 代码质检员** | **管执行流程。** 拿到方案后，它强制开新的 Git 工作区、强迫挂子任务包交给 Agent 干活、强制先写测试才能写业务代码。它确保项目**把事做正确**。 |

### 联合工作流推演：
1. **[由 Spec-Kit 领衔起点]** 我们依然用 `/speckit.specify` 和 `/speckit.plan` 产生完美的业务设计（例如你的 Agentic-HR 系统规范）。
2. **[Superpowers 截胡控制]** 当开始写代码时，`superpowers` 里的 `using-git-worktrees` 技能触发，为你当前的任务开辟一个安全的全新分支跑在沙盒里。
3. **[双剑合璧拆解任务]** `spec-kit` 将 Plan 转化为长青的 Tickets。而 `superpowers` 调用 `writing-plans` 能力，进一步切分为可由单次 5 分钟跑完的代码动作。
4. **[无情的 TDD 监工]** Subagent 开始写代码！`superpowers` 强制拦截，如果 Agent 没有按照 Red-Green-Refactor 规律（先写挂掉的 Test），直接没收代码！

---

## 2. 如何安装并使用 Superpowers？

`Superpowers` 的使用十分简单，因为它被打包成了各家 IDE 的市场扩展（Plugin/Skills）。无论你日常爱用什么“外挂”写代码，基本上都能装。

### 📌 2.1 安装方式 (根据阵营选择)

**A. 如果你使用 Cursor IDE (AI 内建编辑器的王者)**
直接在 Cursor 最右侧的 Agent Chat 窗口中输入：
```bash
/add-plugin superpowers
```
*(或者通过点击右上角功能寻找 plugin marketplace 输入 superpowers 安装)*

**B. 如果你使用 Claude Code CLI (最强终端智能)**
```bash
# 注册官方库通道
/plugin marketplace add obra/superpowers-marketplace
# 安装超能力
/plugin install superpowers@superpowers-marketplace
```

**C. 如果你是 Gemini 极客**
```bash
gemini extensions install https://github.com/obra/superpowers
```

### 📌 2.2 如何使用这股“超能力”

Superpowers 最大的魅力在于：**安装后，你什么都不用管/不用刻意调用。** 它就像一个极其灵敏的监控探头，监听你的意图并**自动劫持** AI 走规范流程。

#### 场景 1：需求不明确时想写代码？
你随意指使：“*去给我写个离职审批的接口。*”
> 🫸 **触发拦截：`brainstorming`**
> 它不会马上生成废柴代码，而是弹大段文字反问你：“审批走几级？需不需要跨部门事件？我们先搞个小调研报告如何？”

#### 场景 2：怕 AI 污染现有代码库？
你命令：“*现在我们来实现这些数据库接口。*”
> 🫸 **触发拦截：`using-git-worktrees`**
> Agent 会悄悄执行 `git worktree add ...`，在一边建了个平行的绝对干净的环境写代码，你在原库甚至看不到变动！完全避免搞烂 `master`。

#### 场景 3：无痛开启多 Agent 和 TDD
你对它说：“*开始狂飙吧。*”
> 🫸 **触发拦截：`subagent-driven-development` & `test-driven-development`**
> 主 Agent 坐在老板椅上，直接启动并调度多个子 Agent 并行。子 Agent 开始：
> 1. 先闷头写 `xx.test.ts`
> 2. 看到报错（Red）
> 3. 写刚刚好通过的业务代码（Green）
> 4. 让主级复审代码质量

> [!CAUTION]
> **副作用警告**：Superpowers 是为了彻底解决“大模型的幻觉以及长上下文胡说八道”的，因此它非常喜欢 **频繁地消耗 Token 来做 Review 和校验**，且做事的风格较慢、固执不听劝。习惯了“大力出奇迹”顺滑生成的开发者，刚开始可能觉得它啰嗦得像一个老学究。
