---
name: speckit-plan
description: 根据功能规格说明书生成技术实现计划。使用在创建规格说明书之后，用于定义架构、技术栈和实施阶段。创建包含详细技术设计的 plan.md。
compatibility: 需要 spec-kit 项目结构和 .specify/ 目录
metadata:
  author: github-spec-kit
  source: templates/commands/plan.md
---

# Speckit Plan 技能

## 用户输入

```text
$ARGUMENTS
```

在继续之前，你**必须**考虑用户输入（如果非空）。

## 预执行检查

**检查扩展钩子（规划之前）**：
- 检查项目根目录是否存在 `.specify/extensions.yml`
- 如果存在，读取并查找 `hooks.before_plan` 键下的条目
- 如果 YAML 无法解析或无效，静默跳过钩子检查

## 大纲

1. **设置**：运行 `.specify/scripts/bash/setup-plan.sh --json` 解析 FEATURE_SPEC、IMPL_PLAN、SPECS_DIR、BRANCH
2. **加载上下文**：读取 FEATURE_SPEC 和宪法文件
3. **执行计划流程**：
   - 填写技术上下文（将未知标记为 "NEEDS CLARIFICATION"）
   - 填写宪法检查部分
   - 评估门控（如果违规无正当理由则报错）
   - 阶段 0：生成 research.md（解决所有 NEEDS CLARIFICATION）
   - 阶段 1：生成 data-model.md、contracts/、quickstart.md
4. **停止并报告**：报告分支、IMPL_PLAN 路径和生成的工件

## 阶段

### 阶段 0：大纲与研究

1. 从技术上下文中提取未知项
2. 生成并分派研究代理
3. 在 `research.md` 中整合发现

**输出**：research.md

### 阶段 1：设计与契约

**前提条件**：`research.md` 完成

1. 从功能规格说明中提取实体 → `data-model.md`
2. 定义接口契约 → `/contracts/`
3. 代理上下文更新

**输出**：data-model.md、/contracts/*、quickstart.md

## 关键规则

- 使用绝对路径
- 门控失败或未解决的澄清报错
