---
name: speckit-implement
description: 执行任务分解中的所有任务来构建功能。使用于任务生成之后，遵循 TDD 方法系统地实现计划的解决方案（如果适用）。
compatibility: 需要 spec-kit 项目结构和 .specify/ 目录
metadata:
  author: github-spec-kit
  source: templates/commands/implement.md
---

# Speckit Implement 技能

## 用户输入

```text
$ARGUMENTS
```

在继续之前，你**必须**考虑用户输入（如果非空）。

## 预执行检查

**检查扩展钩子（实现之前）**：
- 检查项目根目录是否存在 `.specify/extensions.yml`
- 如果存在，读取并查找 `hooks.before_implement` 键下的条目

## 大纲

1. 运行 `.specify/scripts/bash/check-prerequisites.sh --json --require-tasks --include-tasks` 解析 FEATURE_DIR
2. **检查检查清单状态**：如果有任何检查清单不完整，停止并询问用户是否继续
3. 加载并分析实现上下文：tasks.md、plan.md、data-model.md、contracts/、research.md
4. **项目设置验证**：创建/验证忽略文件（.gitignore、.dockerignore 等）
5. 解析 tasks.md 结构并提取任务阶段、依赖、详情
6. 按照任务计划执行实现：
   - **按阶段执行**
   - **尊重依赖**
   - **遵循 TDD 方法**
   - **基于文件的协调**
   - **验证检查点**
7. 进度跟踪和错误处理
8. 完成验证：验证任务完成、功能匹配、测试通过
9. **检查扩展钩子**

## 实现执行规则

- **首先设置**：初始化项目结构、依赖项、配置
- **代码之前测试**
- **核心开发**：实现模型、服务、CLI 命令、端点
- **集成工作**：数据库连接、中间件、日志记录、外部服务
- **收尾和验证**：单元测试、性能优化、文档
