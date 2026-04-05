---
name: speckit-taskstoissues
description: 将 tasks.md 中的任务转换为 GitHub Issues。使用于任务分解之后，在 GitHub 项目管理中跟踪工作项。
compatibility: 需要 spec-kit 项目结构和 .specify/ 目录
metadata:
  author: github-spec-kit
  source: templates/commands/taskstoissues.md
---

# Speckit Taskstoissues 技能

## 用户输入

```text
$ARGUMENTS
```

在继续之前，你**必须**考虑用户输入（如果非空）。

## 大纲

1. 运行 `.specify/scripts/bash/check-prerequisites.sh --json --require-tasks --include-tasks` 获取 FEATURE_DIR 和任务路径
2. 获取 Git 远程：`git config --get remote.origin.url`
3. 对于列表中的每个任务，使用 GitHub MCP 服务器在匹配的仓库中创建一个新 issue

> [!CAUTION]
> 仅当远程是 GITHUB URL 时才继续
> 在任何情况下都绝不要在与远程 URL 不匹配的仓库中创建 issue
