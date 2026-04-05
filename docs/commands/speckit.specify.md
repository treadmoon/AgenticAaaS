---
description: 根据自然语言功能描述创建或更新功能规格说明书
handoffs:
  - label: 构建技术计划
    agent: speckit.plan
    prompt: 为规格说明书创建计划。我正在使用...
  - label: 澄清规格需求
    agent: speckit.clarify
    prompt: 澄清规格需求
    send: true
---

## 用户输入

```text
$ARGUMENTS
```

在继续之前，你**必须**考虑用户输入（如果非空）。

## 预执行检查

**检查扩展钩子（规格说明之前）**：
- 检查项目根目录是否存在 `.specify/extensions.yml`。
- 如果存在，读取并查找 `hooks.before_specify` 键下的条目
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

用户在与触发消息中的 `/speckit.specify` 之后输入的文本**就是**功能描述。假设你在这次对话中始终可以访问它，即使下面的 `$ARGUMENTS` 字面显示。除非用户提供了空命令，否则不要要求用户重复。

给定该功能描述，执行以下操作：

1. **生成简洁的短名称**（2-4 个词）用于分支：
   - 分析功能描述并提取最有意义的关键词
   - 创建一个 2-4 个词的短名称，捕捉功能的本质
   - 尽可能使用"动作-名词"格式（例如，"add-user-auth"、"fix-payment-bug"）
   - 保留技术术语和缩写（OAuth2、API、JWT 等）
   - 保持简洁但足够描述性，一眼就能理解功能
   - 示例：
     - "I want to add user authentication" → "user-auth"
     - "Implement OAuth2 integration for the API" → "oauth2-api-integration"
     - "Create a dashboard for analytics" → "analytics-dashboard"
     - "Fix payment processing timeout bug" → "fix-payment-timeout"

2. **创建功能分支**，运行脚本并使用 `--short-name`（和 `--json`）。在顺序模式下，**不要**传递 `--number`——脚本自动检测下一个可用编号。在时间戳模式下，脚本自动生成 `YYYYMMDD-HHMMSS` 前缀：

   **分支编号模式**：在运行脚本之前，检查 `.specify/init-options.json` 是否存在并读取 `branch_numbering` 值。
   - 如果是 `"timestamp"`，在脚本调用中添加 `--timestamp`（Bash）或 `-Timestamp`（PowerShell）
   - 如果是 `"sequential"` 或不存在，不添加任何额外标志（默认行为）

   - Bash 示例：`.specify/scripts/bash/create-new-feature.sh "$ARGUMENTS" --json --short-name "user-auth" "Add user authentication"`
   - Bash（时间戳）：`.specify/scripts/bash/create-new-feature.sh "$ARGUMENTS" --json --timestamp --short-name "user-auth" "Add user authentication"`
   - PowerShell 示例：`.specify/scripts/bash/create-new-feature.sh "$ARGUMENTS" -Json -ShortName "user-auth" "Add user authentication"`
   - PowerShell（时间戳）：`.specify/scripts/bash/create-new-feature.sh "$ARGUMENTS" -Json -Timestamp -ShortName "user-auth" "Add user authentication"`

   **重要**：
   - **不要**传递 `--number`——脚本自动确定正确的下一个编号
   - 始终包含 JSON 标志（Bash 用 `--json`，PowerShell 用 `-Json`），以便可靠解析输出
   - 每个功能只能运行此脚本一次
   - JSON 在终端中作为输出提供——始终参考它以获取你正在寻找的实际内容
   - JSON 输出将包含 BRANCH_NAME 和 SPEC_FILE 路径
   - 对于参数中的单引号如 "I'm Groot"，使用转义语法：例如 `'I'\''m Groot'`（或尽可能用双引号："I'm Groot"）

3. 加载 `.specify/templates/spec-template.md` 了解所需的章节。

4. 按以下流程执行：

    1. 从输入解析用户描述
       如果为空：错误 "No feature description provided"
    2. 从描述中提取关键概念
       识别：参与者、动作、数据、约束
    3. 对于不明确的方面：
       - 根据上下文和行业标准做出明智的猜测
       - 仅在以下情况下标记 [NEEDS CLARIFICATION: 具体问题]：
         - 选择显著影响功能范围或用户体验
         - 存在多个具有不同含义的合理解释
         - 没有合理的默认值
       - **限制：最多 3 个 [NEEDS CLARIFICATION] 标记**
       - 按影响程度优先排序：范围 > 安全/隐私 > 用户体验 > 技术细节
    4. 填写用户场景和测试章节
       如果没有清晰的用户流程：错误 "Cannot determine user scenarios"
    5. 生成功能需求
       每个需求必须是可测试的
       对未指定的细节使用合理的默认值（在假设章节中记录假设）
    6. 定义成功标准
       创建可衡量的、技术无关的结果
       同时包含定量指标（时间、性能、数量）和定性指标（用户满意度、任务完成率）
       每个标准必须可以在不知道实现细节的情况下进行验证
    7. 识别关键实体（如果涉及数据）
    8. 返回：成功（规格说明书已准备好用于规划）

5. 使用模板结构将规格说明写入 SPEC_FILE，用从功能描述（参数）派生的具体细节替换占位符，同时保留章节顺序和标题。

6. **规格说明书质量验证**：编写初始规格说明后，根据质量标准进行验证：

   a. **创建规格说明书质量检查清单**：使用检查清单模板结构在 `FEATURE_DIR/checklists/requirements.md` 生成检查清单文件，包含以下验证项：

      ```markdown
      # 规格说明书质量检查清单：[功能名称]
      
      **目的**：在进入规划阶段前验证规格说明书的完整性和质量
      **创建日期**：[日期]
      **功能**：[链接至 spec.md]
      
      ## 内容质量
      
      - [ ] 无实现细节（语言、框架、API）
      - [ ] 专注于用户价值与业务需求
      - [ ] 为非技术利益相关者编写
      - [ ] 所有强制章节已完成
      
      ## 需求完整性
      
      - [ ] 无 [NEEDS CLARIFICATION] 标记残留
      - [ ] 需求是可测试且明确的
      - [ ] 成功标准是可衡量的
      - [ ] 成功标准是技术无关的（无实现细节）
      - [ ] 所有验收场景已定义
      - [ ] 已识别边界情况
      - [ ] 范围界限清晰
      - [ ] 依赖关系和假设已识别
      
      ## 功能就绪性
      
      - [ ] 所有功能需求都有清晰的验收标准
      - [ ] 用户场景覆盖主要流程
      - [ ] 功能满足成功标准中定义的可衡量结果
      - [ ] 规格说明书中无实现细节泄露
      
      ## 备注
      
      - 标记为未完成的项目需要在 `/speckit.clarify` 或 `/speckit.plan` 前更新规格说明书
      ```

   b. **运行验证检查**：对照每个检查清单项审查规格说明书：
      - 对每个项目，确定其通过还是失败
      - 记录发现的特定问题（引用相关规格说明书章节）

   c. **处理验证结果**：

      - **如果所有项目通过**：标记检查清单完成并继续步骤 7

      - **如果项目失败（不包括 [NEEDS CLARIFICATION]）**：
        1. 列出失败项目和具体问题
        2. 更新规格说明书以解决每个问题
        3. 重新运行验证直到所有项目通过（最多 3 次迭代）
        4. 如果 3 次迭代后仍然失败，在检查清单备注中记录剩余问题并警告用户

      - **如果 [NEEDS CLARIFICATION] 标记残留**：
        1. 从规格说明书中提取所有 [NEEDS CLARIFICATION: ...] 标记
        2. **限制检查**：如果超过 3 个标记，只保留 3 个最关键的（按范围/安全/UX 影响排序），其余使用明智的猜测
        3. 对于每个需要的澄清（最多 3 个），按以下格式向用户呈现选项：

           ```markdown
           ## 问题 [N]：[主题]
           
           **上下文**：[引用相关规格说明书章节]
           
           **我们需要知道的**：[来自 NEEDS CLARIFICATION 标记的具体问题]
           
           **建议答案**：
           
           | 选项 | 答案 | 含义 |
           |--------|--------|--------------|
           | A      | [第一个建议答案] | [这对功能意味着什么] |
           | B      | [第二个建议答案] | [这对功能意味着什么] |
           | C      | [第三个建议答案] | [这对功能意味着什么] |
           | Custom | 提供你自己的答案 | [如何提供自定义输入的解释] |
           
           **你的选择**：_[等待用户回复]_
           ```

        4. **关键——表格格式**：确保 markdown 表格格式正确：
           - 使用对齐的管道保持一致的间距
           - 每个单元格内容周围应有空格：`| Content |` 而不是 `|Content|`
           - 标题分隔符必须至少有三个破折号：`|--------|`
           - 测试表格在 markdown 预览中是否正确渲染
        5. 按顺序编号问题（Q1、Q2、Q3——最多 3 个）
        6. 在等待回复之前一起呈现所有问题
        7. 等待用户回复所有问题的选择（例如，"Q1: A, Q2: Custom - [details], Q3: B"）
        8. 通过用用户选择或提供的答案替换每个 [NEEDS CLARIFICATION] 标记来更新规格说明书
        9. 所有澄清解决后重新运行验证

   d. **更新检查清单**：每次验证迭代后，更新检查清单文件及其当前通过/失败状态

7. 报告完成，包括分支名称、规格说明书文件路径、检查清单结果，以及下一阶段的准备情况（`/speckit.clarify` 或 `/speckit.plan`）。

8. **检查扩展钩子**：报告完成后，检查项目根目录是否存在 `.specify/extensions.yml`。
   - 如果存在，读取并查找 `hooks.after_specify` 键下的条目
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

**注意：** 脚本在写入之前创建并检出新分支并初始化规格说明书文件。

## 快速指南

- 专注于用户需要**什么**以及**为什么**。
- 避免如何实现（无技术栈、API、代码结构）。
- 为业务利益相关者编写，而非开发人员。
- **不要**创建嵌入规格说明书中的任何检查清单。那将是一个单独的命令。

### 章节要求

- **强制章节**：每个功能都必须完成
- **可选章节**：仅在功能相关时包含
- 当章节不适用时，完全删除（不要留作 "N/A"）

### AI 生成指南

从用户提示创建此规格说明书时：

1. **做出明智的猜测**：使用上下文、行业标准和常见模式来填补空白
2. **记录假设**：在"假设"章节中记录合理的默认值
3. **限制澄清**：最多 3 个 [NEEDS CLARIFICATION] 标记——仅在以下关键决策时使用：
   - 显著影响功能范围或用户体验
   - 具有不同含义的多种合理解释
   - 缺乏任何合理的默认值
4. **优先排序澄清**：范围 > 安全/隐私 > 用户体验 > 技术细节
5. **像测试人员一样思考**：每个模糊的需求都应该无法通过"可测试且明确"的检查清单项目
6. **需要澄清的常见领域**（仅在无合理默认值时）：
   - 功能范围和边界（包括/排除特定用例）
   - 用户类型和权限（如果存在多种冲突解释）
   - 安全/合规要求（当法律/财务意义重大时）

### 成功标准指南

成功标准必须：

1. **可衡量**：包含具体指标（时间、百分比、数量、比率）
2. **技术无关**：不提及框架、语言、数据库或工具
3. **以用户为中心**：从用户/业务角度描述结果，而非系统内部
4. **可验证**：可以在不知道实现细节的情况下进行测试/验证

**好的示例**：

- "用户可以在 3 分钟内完成结账"
- "系统支持 10,000 并发用户"
- "95% 的搜索在 1 秒内返回结果"
- "任务完成率提高 40%"

**坏的示例**（面向实现）：

- "API 响应时间低于 200ms"（太技术化，使用"用户立即看到结果"）
- "数据库可处理 1000 TPS"（实现细节，使用面向用户的指标）
- "React 组件高效渲染"（框架特定）
- "Redis 缓存命中率超过 80%"（技术特定）
