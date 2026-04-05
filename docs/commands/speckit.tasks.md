---
description: 将实现计划分解为可操作的任务列表。用于规划之后创建结构化的任务细分。生成带有顺序和依赖感知任务的 tasks.md。
handoffs:
  - label: 进行一致性分析
    agent: speckit.analyze
    prompt: 运行项目一致性分析
    send: true
  - label: 实现项目
    agent: speckit.implement
    prompt: 按阶段开始实现
    send: true
---

## 用户输入

```text
$ARGUMENTS
```

在继续之前，你**必须**考虑用户输入（如果非空）。

## 预执行检查

**检查扩展钩子（任务生成之前）**：
- 检查项目根目录是否存在 `.specify/extensions.yml`。
- 如果存在，读取并查找 `hooks.before_tasks` 键下的条目
- 如果 YAML 无法解析或无效，静默跳过钩子检查并正常继续
- 过滤掉 `enabled` 明确设置为 `false` 的钩子。没有 `enabled` 字段的钩子默认为启用。
- 对于每个剩余钩子，**不要**尝试解释或评估钩子 `condition` 表达式：
  - 如果钩子没有 `condition` 字段，或为 null/空，则认为钩子可执行
  - 如果钩子定义了非空 `condition`，跳过该钩子，将条件评估留给 HookExecutor 实现
- 对于每个可执行的钩子，根据其 `optional` 标志输出以下内容：
  - **可选钩子**（`optional: true`）：
    ```
    ## 扩展钩子

    **可选前置钩子**：{extension}
    命令：`/{command}`
    描述：{description}

    提示词：{prompt}
    执行命令：`/{command}`
    ```
  - **强制钩子**（`optional: false`）：
    ```
    ## 扩展钩子

    **自动前置钩子**：{extension}
    执行中：`/{command}`
    EXECUTE_COMMAND: {command}
    
    在继续执行大纲之前等待钩子命令结果。
    ```
- 如果没有注册钩子或 `.specify/extensions.yml` 不存在，静默跳过

## 大纲

1. **设置**：从仓库根目录运行 `.specify/scripts/bash/check-prerequisites.sh --json`，解析 FEATURE_DIR 和 AVAILABLE_DOCS 列表。所有路径必须为绝对路径。对于参数中的单引号如 "I'm Groot"，使用转义语法：例如 `'I'\''m Groot'`（或尽可能用双引号："I'm Groot"）。

2. **加载设计文档**：从 FEATURE_DIR 读取：
   - **必需**：plan.md（技术栈、库、结构）、spec.md（带优先级用户故事）
   - **可选**：data-model.md（实体）、contracts/（接口契约）、research.md（决策）、quickstart.md（测试场景）
   - 注意：并非所有项目都有所有文档。根据可用的内容生成任务。

3. **执行任务生成流程**：
   - 加载 plan.md 并提取技术栈、库、项目结构
   - 加载 spec.md 并提取用户故事及其优先级（P1、P2、P3 等）
   - 如果 data-model.md 存在：提取实体并映射到用户故事
   - 如果 contracts/ 存在：映射接口契约到用户故事
   - 如果 research.md 存在：提取设置任务的决策
   - 按用户故事组织生成任务（参见下方任务生成规则）
   - 生成显示用户故事完成顺序的依赖图
   - 创建每个用户故事的并行执行示例
   - 验证任务完整性（每个用户故事都有所有需要的任务，可独立测试）

4. **生成 tasks.md**：使用 `.specify/templates/tasks-template.md` 作为结构，填写：
   - 来自 plan.md 的正确功能名称
   - 阶段 1：设置任务（项目初始化）
   - 阶段 2：基础任务（所有用户故事的阻塞先决条件）
   - 阶段 3+：每个用户故事一个阶段（按 spec.md 中的优先级顺序）
   - 每个阶段包括：故事目标、独立测试标准、测试（如果请求）、实现任务
   - 最终阶段：收尾和横切关注点
   - 所有任务必须遵循严格的检查清单格式（参见下方任务生成规则）
   - 每个任务有清晰的文件路径
   - 依赖部分显示故事完成顺序
   - 每个故事的并行执行示例
   - 实现策略部分（MVP 优先，增量交付）

5. **报告**：输出生成的 tasks.md 路径和摘要：
   - 总任务数
   - 每个用户故事的任务数
   - 识别的并行机会
   - 每个故事的独立测试标准
   - 建议的 MVP 范围（通常只是用户故事 1）
   - 格式验证：确认所有任务遵循检查清单格式（复选框、ID、标签、文件路径）

6. **检查扩展钩子**：tasks.md 生成后，检查项目根目录是否存在 `.specify/extensions.yml`。
   - 如果存在，读取并查找 `hooks.after_tasks` 键下的条目
   - 如果 YAML 无法解析或无效，静默跳过钩子检查并正常继续
   - 过滤掉 `enabled` 明确设置为 `false` 的钩子。没有 `enabled` 字段的钩子默认为启用。
   - 对于每个剩余钩子，**不要**尝试解释或评估钩子 `condition` 表达式：
     - 如果钩子没有 `condition` 字段，或为 null/空，则认为钩子可执行
     - 如果钩子定义了非空 `condition`，跳过该钩子，将条件评估留给 HookExecutor 实现
   - 对于每个可执行的钩子，根据其 `optional` 标志输出以下内容：
     - **可选钩子**（`optional: true`）：
       ```
       ## 扩展钩子

       **可选钩子**：{extension}
       命令：`/{command}`
       描述：{description}

       提示词：{prompt}
       执行命令：`/{command}`
       ```
     - **强制钩子**（`optional: false`）：
       ```
       ## 扩展钩子

       **自动钩子**：{extension}
       执行中：`/{command}`
       EXECUTE_COMMAND: {command}
       ```
   - 如果没有注册钩子或 `.specify/extensions.yml` 不存在，静默跳过

任务生成的上下文：$ARGUMENTS

tasks.md 应该可以立即执行——每个任务必须足够具体，以便 LLM 无需额外上下文即可完成。

## 任务生成规则

**关键**：任务必须按用户故事组织，以实现独立实现和测试。

**测试是可选的**：仅在功能规格说明中明确请求或用户要求 TDD 方法时才生成测试任务。

### 检查清单格式（必需）

每个任务必须严格遵循此格式：

```text
- [ ] [TaskID] [P?] [Story?] 带文件路径的描述
```

**格式组件**：

1. **复选框**：始终以 `- [ ]`（markdown 复选框）开头
2. **任务 ID**：按执行顺序的序列号（T001、T002、T003...）
3. **[P] 标记**：仅在任务可并行化时包含（不同文件，不依赖于未完成的任务）
4. **[Story] 标签**：仅用户故事阶段任务必需
   - 格式：[US1]、[US2]、[US3] 等（映射到 spec.md 中的用户故事）
   - 设置阶段：无故事标签
   - 基础阶段：无故事标签
   - 用户故事阶段：必须有故事标签
   - 收尾阶段：无故事标签
5. **描述**：带确切文件路径的清晰动作

**示例**：

- ✅ 正确：`- [ ] T001 Create project structure per implementation plan`
- ✅ 正确：`- [ ] T005 [P] Implement authentication middleware in src/middleware/auth.py`
- ✅ 正确：`- [ ] T012 [P] [US1] Create User model in src/models/user.py`
- ✅ 正确：`- [ ] T014 [US1] Implement UserService in src/services/user_service.py`
- ❌ 错误：`- [ ] Create User model`（缺少 ID 和故事标签）
- ❌ 错误：`T001 [US1] Create model`（缺少复选框）
- ❌ 错误：`- [ ] [US1] Create User model`（缺少任务 ID）
- ❌ 错误：`- [ ] T001 [US1] Create model`（缺少文件路径）

### 任务组织

1. **来自用户故事（spec.md）** - 主要组织方式：
   - 每个用户故事（P1、P2、P3...）有自己的阶段
   - 将所有相关组件映射到其故事：
     - 该故事需要的模型
     - 该故事需要的服务
     - 该故事需要的接口/UI
     - 如果请求测试：该故事的特定测试
   - 标记故事依赖关系（大多数故事应该是独立的）

2. **来自契约**：
   - 将每个接口契约 → 映射到其服务的用户故事
   - 如果请求测试：每个接口契约 → 该故事阶段中实现前的契约测试任务 [P]

3. **来自数据模型**：
   - 将每个实体映射到需要它的用户故事
   - 如果实体服务多个故事：放在最早的故事或设置阶段
   - 关系 → 适当故事阶段的服务层任务

4. **来自设置/基础设施**：
   - 共享基础设施 → 设置阶段（阶段 1）
   - 基础/阻塞任务 → 基础阶段（阶段 2）
   - 故事特定设置 → 在该故事的阶段内

### 阶段结构

- **阶段 1**：设置（项目初始化）
- **阶段 2**：基础（阻塞先决条件——必须在用户故事之前完成）
- **阶段 3+**：按优先级顺序的用户故事（P1、P2、P3...）
  - 在每个故事内：测试（如果请求）→ 模型 → 服务 → 端点 → 集成
  - 每个阶段应该是一个完整的、可独立测试的增量
- **最终阶段**：收尾和横切关注点
