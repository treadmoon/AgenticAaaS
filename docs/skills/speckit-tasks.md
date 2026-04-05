---
name: speckit-tasks
description: 将实现计划分解为可操作的任务列表。使用于规划之后创建结构化的任务细分。生成带有顺序和依赖感知任务的 tasks.md。
compatibility: 需要 spec-kit 项目结构和 .specify/ 目录
metadata:
  author: github-spec-kit
  source: templates/commands/tasks.md
---

# Speckit Tasks 技能

## 用户输入

```text
$ARGUMENTS
```

在继续之前，你**必须**考虑用户输入（如果非空）。

## 预执行检查

**检查扩展钩子（任务生成之前）**：
- 检查项目根目录是否存在 `.specify/extensions.yml`
- 如果存在，读取并查找 `hooks.before_tasks` 键下的条目

## 大纲

1. **设置**：运行 `.specify/scripts/bash/check-prerequisites.sh --json` 解析 FEATURE_DIR 和 AVAILABLE_DOCS
2. **加载设计文档**：读取 plan.md、spec.md、data-model.md（如果存在）、contracts/（如果存在）
3. **执行任务生成流程**
4. **生成 tasks.md**：使用模板结构，按用户故事组织任务
5. **报告**：输出 tasks.md 路径、任务数量、并行机会、MVP 范围

## 任务生成规则

**关键**：任务必须按用户故事组织，以实现独立实现和测试。

**测试是可选的**：仅在功能规格说明中明确请求或用户要求 TDD 方法时才生成测试任务。

### 检查清单格式（必需）

每个任务必须严格遵循此格式：

```text
- [ ] [TaskID] [P?] [Story?] 带文件路径的描述
```

格式组件：
1. **复选框**：始终以 `- [ ]` 开头
2. **任务 ID**：按执行顺序的序列号（T001、T002...）
3. **[P] 标记**：仅在任务可并行化时包含
4. **[Story] 标签**：仅用户故事阶段任务必需
5. **描述**：带确切文件路径的清晰动作

### 任务组织

1. **来自用户故事（spec.md）** - 主要组织方式
2. **来自契约**
3. **来自数据模型**
4. **来自设置/基础设施**

### 阶段结构

- **阶段 1**：设置（项目初始化）
- **阶段 2**：基础（阻塞先决条件）
- **阶段 3+**：按优先级顺序的用户故事
- **最终阶段**：收尾和横切关注点
