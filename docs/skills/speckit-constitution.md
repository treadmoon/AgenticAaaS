---
name: speckit-constitution
description: 创建或更新项目治理原则和开发指南。使用于项目开始时建立代码质量、测试标准和指导所有开发的架构约束。
compatibility: 需要 spec-kit 项目结构和 .specify/ 目录
metadata:
  author: github-spec-kit
  source: templates/commands/constitution.md
---

# Speckit Constitution 技能

## 用户输入

```text
$ARGUMENTS
```

在继续之前，你**必须**考虑用户输入（如果非空）。

## 大纲

你正在更新 `.specify/memory/constitution.md` 中的项目章程。此文件是一个**模板**，包含方括号中的占位符标记。

按此流程执行：

1. 加载现有章程，识别每个 `[ALL_CAPS_IDENTIFIER]` 占位符
2. 收集/派生占位符的值
3. 起草更新的章程内容
4. 一致性传播检查清单
5. 生成同步影响报告
6. 最终输出前的验证
7. 将完成的章程写回文件
8. 向用户输出最终摘要

## 版本规则

`CONSTITUTION_VERSION` 必须根据语义版本规则递增：

- **MAJOR**：向后不兼容的治理/原则移除或重新定义
- **MINOR**：添加了新原则/章节或实质性扩展了指导
- **PATCH**：澄清、措辞、 typo 修复、非语义细化

## 格式和样式要求

- 完全按照模板中的 Markdown 标题使用
- 换行长理由行以保持可读性（理想情况下 <100 个字符）
- 章节之间保持单个空行
- 避免尾随空格

## 治理日期

- `RATIFICATION_DATE`：原始采用日期
- `LAST_AMENDED_DATE`：如果进行了更改则是今天，否则保留之前的
