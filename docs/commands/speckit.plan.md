---
description: 根据功能规格说明书生成技术实现计划。使用前需先创建规格说明书，用于定义架构、技术栈和实施阶段。创建包含详细技术设计的 plan.md。
handoffs:
  - label: 创建任务
    agent: speckit.tasks
    prompt: 将计划分解为任务
    send: true
  - label: 创建检查清单
    agent: speckit.checklist
    prompt: 为以下领域创建检查清单...
---

## 用户输入

```text
$ARGUMENTS
```

在继续之前，你**必须**考虑用户输入（如果非空）。

## 预执行检查

**检查扩展钩子（规划之前）**：
- 检查项目根目录是否存在 `.specify/extensions.yml`。
- 如果存在，读取并查找 `hooks.before_plan` 键下的条目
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

1. **设置**：从仓库根目录运行 `.specify/scripts/bash/setup-plan.sh --json`，解析 FEATURE_SPEC、IMPL_PLAN、SPECS_DIR、BRANCH。对于参数中的单引号如 "I'm Groot"，使用转义语法：例如 `'I'\''m Groot'`（或尽可能用双引号："I'm Groot"）。

2. **加载上下文**：读取 FEATURE_SPEC 和 `.specify/memory/constitution.md`。加载 IMPL_PLAN 模板（已复制）。

3. **执行计划流程**：按照 IMPL_PLAN 模板的结构：
   - 填写技术上下文（将未知标记为 "NEEDS CLARIFICATION"）
   - 从宪法检查部分填写宪法检查部分
   - 评估门控（如果违规无正当理由则报错）
   - 阶段 0：生成 research.md（解决所有 NEEDS CLARIFICATION）
   - 阶段 1：生成 data-model.md、contracts/、quickstart.md
   - 阶段 1：通过运行代理脚本更新代理上下文
   - 设计后重新评估宪法检查

4. **停止并报告**：命令在阶段 2 规划后结束。报告分支、IMPL_PLAN 路径和生成的工件。

5. **检查扩展钩子**：报告后，检查项目根目录是否存在 `.specify/extensions.yml`。
   - 如果存在，读取并查找 `hooks.after_plan` 键下的条目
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

## 阶段

### 阶段 0：大纲与研究

1. **从上述技术上下文中提取未知项**：
   - 对于每个 NEEDS CLARIFICATION → 研究任务
   - 对于每个依赖项 → 最佳实践任务
   - 对于每个集成 → 模式任务

2. **生成并分派研究代理**：

   ```text
   对于技术上下文中的每个未知项：
     任务："为 {feature context} 研究 {unknown}"
   对于每个技术选择：
     任务："为 {domain} 中的 {tech} 找到最佳实践"
   ```

3. **在 `research.md` 中整合发现**，使用格式：
   - 决策：[选择了什么]
   - 理由：[为什么选择]
   - 考虑的替代方案：[还评估了什么]

**输出**：research.md，包含所有 NEEDS CLARIFICATION 已解决

### 阶段 1：设计与契约

**前提条件**：`research.md` 完成

1. **从功能规格说明中提取实体** → `data-model.md`：
   - 实体名称、字段、关系
   - 来自需求的验证规则
   - 状态转换（如适用）

2. **定义接口契约**（如果项目有外部接口）→ `/contracts/`：
   - 识别项目向用户或其他系统公开的接口
   - 记录适合项目类型的契约格式
   - 示例：库的公共 API、CLI 工具的命令模式、Web 服务的端点、解析器的语法、应用程序的 UI 契约
   - 如果项目是纯内部的则跳过（构建脚本、一次性工具等）

3. **代理上下文更新**：
   - 运行 `.specify/scripts/bash/update-agent-context.sh agy`
   - 这些脚本检测正在使用的 AI 代理
   - 更新相应的代理特定上下文文件
   - 仅添加当前计划中的新技术
   - 在标记之间保留手动添加的内容

**输出**：data-model.md、/contracts/*、quickstart.md、代理特定文件

## 关键规则

- 使用绝对路径
- 门控失败或未解决的澄清报错
