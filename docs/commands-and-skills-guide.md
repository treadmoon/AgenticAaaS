# Speckit Commands & Skills 使用指南

## 整体定位

Speckit 是一套**规格驱动的开发工作流**，核心思路是：**先想清楚要做什么，再想怎么实现，最后按任务执行**。

整个流程分为 6 个阶段：

```
需求 → 澄清 → 规划 → 任务分解 → 分析 → 实现
```

每个阶段都有对应的命令来驱动。

---

## 完整工作流示例

假设你接到一个需求："给系统增加用户注册功能"

### 完整流程走一遍

**Step 1**：`/speckit.specify` 把需求写成规格说明书
```
用户: /speckit.specify 我想给系统增加用户注册功能
```
→ 自动创建分支，生成 `spec.md`，包含用户故事、功能需求、成功标准

**Step 2**：`/speckit.clarify` 补充缺失细节
```
用户: /speckit.clarify
```
→ AI 问几个问题，比如"需要邮箱验证吗"、"支持第三方登录吗"，回答后自动更新到 spec.md

**Step 3**：`/speckit.plan` 生成技术方案
```
用户: /speckit.plan
```
→ 自动研究技术选型，生成 `plan.md`（架构、数据库设计、API 契约等），同时生成 `data-model.md`、`contracts/` 等

**Step 4**：`/speckit.checklist` 质量检查
```
用户: /speckit.checklist 安全
```
→ 为安全领域生成检查清单，检查 spec 中的需求写得好不好

**Step 5**：`/speckit.tasks` 拆解任务
```
用户: /speckit.tasks
```
→ 把 plan 拆成 T001、T002... 一个个可执行的任务

**Step 6**：`/speckit.analyze` 一致性检查
```
用户: /speckit.analyze
```
→ 检查 spec、plan、tasks 三者是否对齐，有无遗漏

**Step 7**：`/speckit.taskstoissues` 导入 GitHub
```
用户: /speckit.taskstoissues
```
→ 把任务转成 GitHub Issue，方便项目管理

**Step 8**：`/speckit.implement` 开始写代码
```
用户: /speckit.implement
```
→ 按任务列表一个个执行，AI 自动推进

---

## 命令详解

### 1. `/speckit.specify`

**作用**：把自然语言需求转化为结构化的规格说明书（spec.md）

**调用时机**：
- 有新功能想法，但还没形成文档
- 需求只有一句话或一段描述，需要扩展成完整规格

**输出**：`spec.md`（分支上）

**举例**：
```
/speckit.specify 用户可以通过手机号注册，并且支持微信一键登录
```
→ 自动创建分支 `feat/user-registration`，生成包含用户故事（注册、成功登录、失败处理）、功能需求（手机号格式校验、短信验证码、微信授权）、成功标准（注册成功率、登录耗时）的规格说明书

---

### 2. `/speckit.clarify`

**作用**：对 spec 中的模糊地带提问，把歧义消除掉

**调用时机**：
- spec 写完后，发现有些细节没说清楚
- 适合在 `/speckit.plan` 之前做，减少返工

**输出**：更新后的 `spec.md`（在 Clarifications 章节记录问答）

**举例**：
```
/speckit.clarify
```
→ AI 发现 spec 里写了"支持第三方登录"但没说清楚是微信还是支付宝，按顺序一个个问你：
- Q1: 支持哪些第三方登录方式？| A 微信 | B 支付宝 | C Google | D 全部
- Q2: 是否需要邮箱激活？| A 必须激活 | B 可选激活 | C 不需要
- （最多问 5 个）

---

### 3. `/speckit.plan`

**作用**：把规格说明书转化为技术实现方案

**调用时机**：
- spec 完成了，`/speckit.clarify` 也做完了
- 需要决定用什么技术栈、怎么架构、数据库怎么设计

**输出**：
- `plan.md`（技术栈、架构、文件结构）
- `data-model.md`（数据实体）
- `contracts/`（API 契约）
- `research.md`（技术调研）
- `quickstart.md`（快速上手指南）

**举例**：
```
/speckit.plan
```
→ AI 分析后决定：
- 技术栈：Node.js + Express + PostgreSQL
- 认证方案：JWT + Redis
- 数据库表：users、user_sessions
- 阶段一做数据库、阶段二做 API、阶段三做微信登录

---

### 4. `/speckit.checklist`

**作用**：生成需求质量检查清单，帮你检查"需求写得够不够好"

**调用时机**：
- spec 写完后，想检查需求是否清晰完整
- 团队 review 前想有个 checklist
- 也可以在实现前做最终确认

**核心概念**：这个命令不是测代码，而是"测"规格说明书的文字质量——就像单元测试测代码一样

**输出**：`FEATURE_DIR/checklists/*.md`（例如 `security.md`、`ux.md`）

**举例**：
```
/speckit.checklist 安全
```
→ 生成安全领域的检查清单：
```
- [ ] CHK001 - 是否为所有受保护资源指定了身份验证需求？[覆盖率]
- [ ] CHK002 - 是否为敏感信息定义了数据保护需求？[完整性]
- [ ] CHK003 - 是否记录了威胁模型并对齐了需求？[可追溯性]
- [ ] CHK004 - 安全需求是否与合规义务一致？[一致性]
- [ ] CHK005 - 是否定义了安全失败/违规响应需求？[Gap, 异常流程]
```

```
/speckit.checklist UX
```
→ 生成用户体验领域的检查清单：
```
- [ ] CHK001 - 是否为所有交互元素指定了无障碍需求？[覆盖率]
- [ ] CHK002 - 是否定义了图像加载失败时的回退行为？[边界情况]
- [ ] CHK003 - '突出显示'是否用具体尺寸量化？[清晰度]
```

---

### 5. `/speckit.tasks`

**作用**：把 plan 拆成一个个可执行的任务

**调用时机**：
- plan 写完后
- 需要按任务列表一步步实现时

**输出**：`tasks.md`

**举例**：
```
/speckit.tasks
```
→ 生成任务列表：
```
Phase 1: 设置
- [ ] T001 初始化 Node.js 项目结构
- [ ] T002 配置 PostgreSQL 数据库连接

Phase 2: 基础
- [ ] T003 创建 users 表及迁移脚本
- [ ] T004 实现 JWT 认证中间件

Phase 3: 用户注册 (US1)
- [ ] T005 [P] [US1] 创建 User 模型 in src/models/user.ts
- [ ] T006 [P] [US1] 实现注册 API 端点 in src/routes/auth.ts
- [ ] T007 [US1] 集成短信验证码服务
- [ ] T008 [US1] 编写注册流程单元测试
```

---

### 6. `/speckit.analyze`

**作用**：检查 spec、plan、tasks 三份文档之间是否一致

**调用时机**：
- tasks 写完后，想确保没有遗漏或矛盾
- 在开始实现之前做最后一次检查

**输出**：分析报告（不修改任何文件，只输出结果）

**举例**：
```
/speckit.analyze
```
→ 输出报告：
```
## 规格说明书分析报告

| ID | 类别 | 严重性 | 位置 | 摘要 |
|----|------|--------|------|------|
| A1 | 覆盖差距 | 高 | spec.md:FR-5 | 注册成功邮件通知没有对应任务 |
| A2 | 歧义 | 中 | spec.md:SC-3 | "快速响应"缺少具体时间指标 |

**指标：**
- 需求总数: 12
- 任务总数: 18
- 覆盖率 %: 92%
- 关键问题: 1

**下一步操作：**
⚠️ 建议在 /speckit.implement 前解决 A1
```

---

### 7. `/speckit.implement`

**作用**：按 tasks.md 的任务列表逐步执行实现

**调用时机**：
- tasks 确认无误后
- 开始正式写代码

**输出**：实际的代码改动

**举例**：
```
/speckit.implement
```
→ AI 按任务列表一个个执行，每完成一个任务就标记 `[X]`：
```
[T001] ✅ 完成 - 初始化 Node.js 项目结构
[T002] ✅ 完成 - 配置 PostgreSQL 数据库连接
[T003] 🔄 进行中 - 创建 users 表及迁移脚本
...
```

**注意**：执行前会检查 checklists 状态，如果检查清单还有未完成项，会暂停让你确认是否继续

---

### 8. `/speckit.taskstoissues`

**作用**：把 tasks.md 中的任务转为 GitHub Issue

**调用时机**：
- tasks 写完后
- 想用 GitHub Projects 管理任务进度

**输出**：GitHub Issues

**举例**：
```
/speckit.taskstoissues
```
→ 为每个任务在 GitHub 上创建 Issue，标题如：
- `[T001] 初始化 Node.js 项目结构`
- `[T003] 创建 users 表及迁移脚本`

---

### 9. `/speckit.constitution`

**作用**：定义项目宪章，建立团队开发原则

**调用时机**：
- 项目刚开始时，一次性设置
- 或有新的开发原则需要统一时

**输出**：`.specify/memory/constitution.md`

**举例**：
```
/speckit.constitution
```
→ 引导你定义：
- 项目名称
- 核心原则（比如"所有 API 必须有单元测试"、"禁止硬编码密码"）
- 审批流程
- 修订规则

---

## Commands vs Skills 关系

```
.agent/commands/  ← AI 实际执行的完整工作流定义（英文）
docs/commands/   ← commands 的中文完整翻译版
.agent/skills/    ← AI 快速参考版（英文）
docs/skills/      ← skills 的中文精简版
```

**理解重点**：

| | Commands | Skills |
|--|---------|--------|
| 用途 | AI 执行时的完整操作手册 | AI 快速理解这个命令是什么 |
| 内容 | 包含每个步骤的详细逻辑 | 只包含高层次目的和核心规则 |
| 团队阅读 | 偏技术细节，不适合非开发人员 | 精简好读，适合产品、QA 等理解流程 |

---

## 快速参考表

| 场景 | 应该用什么 |
|------|----------|
| 有一个功能想法，想文档化 | `/speckit.specify` |
| spec 里有模糊的地方，需要问清楚 | `/speckit.clarify` |
| 想好要做什么了，需要技术方案 | `/speckit.plan` |
| 想检查需求写得够不够好 | `/speckit.checklist` |
| 方案定好了，要拆成任务 | `/speckit.tasks` |
| 任务写完了，想检查有没有问题 | `/speckit.analyze` |
| 一切就绪，开始写代码 | `/speckit.implement` |
| 想把任务同步到 GitHub | `/speckit.taskstoissues` |
| 项目刚启动，定义团队规则 | `/speckit.constitution` |

---

## 常见流程组合

### 最小流程（快速迭代）
```
/speckit.specify → /speckit.plan → /speckit.tasks → /speckit.implement
```

### 标准流程（带检查）
```
/speckit.specify → /speckit.clarify → /speckit.plan → /speckit.checklist → /speckit.tasks → /speckit.analyze → /speckit.implement
```

### 团队协作流程（带 GitHub）
```
/speckit.specify → /speckit.plan → /speckit.tasks → /speckit.taskstoissues → /speckit.implement
```
