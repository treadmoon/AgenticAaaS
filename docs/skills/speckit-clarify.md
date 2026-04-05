---
name: speckit-clarify
description: 针对规格说明书指定不足的领域进行结构化澄清工作流。使用于规划之前，通过基于覆盖率的提问来解析歧义。将答案记录在规格说明书澄清部分。
compatibility: 需要 spec-kit 项目结构和 .specify/ 目录
metadata:
  author: github-spec-kit
  source: templates/commands/clarify.md
---

# Speckit Clarify 技能

## 用户输入

```text
$ARGUMENTS
```

在继续之前，你**必须**考虑用户输入（如果非空）。

## 大纲

目标：检测并减少活动功能规格说明书中的歧义或缺失决策点，并将澄清直接记录在规格说明书文件中。

此澄清工作流预期在调用 `/speckit.plan` **之前**运行（并完成）。

## 执行步骤

1. 运行 `.specify/scripts/bash/check-prerequisites.sh --json --paths-only` 获取 FEATURE_DIR 和 FEATURE_SPEC
2. 加载当前规格说明书文件，执行结构化的歧义和覆盖率扫描，标记每个类别为：清晰/部分/缺失
3. 生成最多 5 个优先级的候选澄清问题队列
4. 顺序提问循环（交互式）：一次只呈现一个问题
5. 每个接受答案后的增量更新
6. 验证
7. 将更新的规格说明书写回 FEATURE_SPEC
8. 报告完成：提问和回答的问题数量、更新的章节、覆盖率摘要

## 行为规则

- 如果没有发现有意义的歧义，回复"未检测到值得正式澄清的关键歧义"
- 如果规格说明书文件缺失，指示用户先运行 `/speckit.specify`
- 永远不要超过 5 个已问问题的总数
- 尊重用户提前终止信号
