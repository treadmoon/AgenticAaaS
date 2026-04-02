这是为您整理的 **《Agentic-driven HR 系统：组织管理技术规格全集 (AOMS Spec Full Edition)》**。

这份文档直接遵循 `github/spec-kit` 的 **SDD (Spec-Driven Development)** 规范，您可以将其完整投喂给 **Cursor**、**Windsurf** 或 **Trae** 等 AI IDE，作为项目的“真理来源”进行自动化代码生成。

---

# 📑 Agentic HR 系统：组织管理技术规格全集 (v1.0)

## 0. 项目元数据
* **项目代号：** AOMS (Agentic Org Management System)
* **产品架构：** Agentic-driven AaaS (Agent 即服务)
* **开发准则：** Spec-Driven Development (基于 `spec-kit`)
* **核心理念：** 组织即 Agent 的上下文，变动即事件的涟漪。

---

## 1. Constitution (项目宪法 - 核心准则)
> **Agent 在执行任何逻辑前必须校验的底层红线：**

1.  **C1: Intent-Based Change (意图驱动)：** 严禁直接 CRUD 数据库。所有变更需通过 `Intent` 发起，由 Agent 评估 `Policy` 后执行。
2.  **C2: Zero-Orphan Policy (零孤儿原则)：** 任何实体变动后不得逻辑孤立。调岗必有去向，离职必有交接。
3.  **C3: Temporal Traceability (时间旅行)：** 数据不可物理删除。所有变动必须基于事件溯源（Event Sourcing），支持查询历史任意时刻架构。
4.  **C4: Cost-Awareness (成本觉醒)：** 任何涉及人/岗的变动，必须实时计算对 `BudgetBucket`（预算桶）的影响。

---

## 2. Specification (业务规格定义)

### 2.1 Domain Entities (领域实体)
| 实体名称 | 定义 | 核心属性 |
| :--- | :--- | :--- |
| **Actor** | 自然人 | UUID, SkillTags, CurrentPosition, Status |
| **Position** | 岗位 (坑位) | NodeID, RoleID, CompPackageID, ReportsTo |
| **Node** | 组织节点 (部/组) | ParentID, BudgetLimit, HC_Quota, ManagerID |
| **CompPackage** | 薪资套包 | BasePay, BonusRatio, Allowance, GradeBand |

### 2.2 Core Agent Scenarios (核心 Agent 场景)
* **Scenario A: RippleEffect (涟漪反应)**
    * **触发器：** Actor 状态变更（离职/调岗/休假）。
    * **逻辑：** 自动扫描待处理审批流 -> 匹配 `ReportsTo` 或 `Proxy` -> 执行重定向 -> 通知相关方。
* **Scenario B: BudgetGuard (预算守卫)**
    * **触发器：** 涉及薪资套包的岗位变动。
    * **逻辑：** 实时计算 `NewTotalCost` -> 对比 `Node.BudgetLimit` -> 超标时挂起并请求人工干预。

---

## 3. Atomic Tools Spec (原子工具集)
> **这是 Agent 能够调用的“手”，需在 `tools/` 目录下实现：**

### 组 1：组织关系类
* **`AssignActorToPosition(actor_id, position_id, reason)`**
    * *功能：* 建立人岗关联，自动继承岗位权限与汇报线。
* **`TerminateRelationship(actor_id, exit_type)`**
    * *功能：* 断开所有组织关联，触发权限回收事件。

### 组 2：薪酬财务类
* **`LinkCompPackageToPosition(position_id, package_template_id)`**
    * *功能：* 为岗位定薪范围，锁定预算额度。
* **`SyncActorCompensation(actor_id, amount)`**
    * *功能：* 个人实发薪资同步。若 `amount` 超出岗位 `GradeBand`，强制触发告警。

---

## 4. Implementation Roadmap (执行计划)

### Phase 1: Foundation (基础设施)
* [ ] 配置 `spec-kit` 环境，定义 JSON Schema 校验器。
* [ ] 实现基于事件流（Event Stream）的日志系统。
* [ ] **Mac 环境适配：** 确保 Node.js 20+ 环境下的并发处理能力。

### Phase 2: Agent Tools Implementation
* [ ] 开发上述 4 个原子工具的底层逻辑。
* [ ] 封装 `IAMConnector`，模拟与外部系统（飞书/GitHub）的同步。

### Phase 3: Actionable UI (低代码化)
* [ ] 在低代码画布中实现“组织演变预览”。
* [ ] 集成 **Shadow Calculation** 边栏，显示变动成本预估。

### Phase 4: Agent Portal (长期规划)
* [ ] 借鉴腾讯 ADP 思想，构建智能路由中心（Router Agent）。

---

## 5. Clarification (待明确细节)
1.  **矩阵管理：** 虚线汇报（Dotted Line）在涟漪反应中的优先级（目前默认为直线汇报优先）。
2.  **审批回滚：** 若 Agent 自动重定向审批失败，系统应默认回滚至“待人工介入”状态。

---

### PM 寄语：
这份全集不仅是文档，更是你系统的 **DNA**。在开发过程中，每当遇到思路模糊，请回到 **Section 1 (Constitution)**。如果一个功能违反了宪法，那么它就是“过时的 SaaS 思路”，必须重构。

**现在，您可以直接将此文档发给 AI 助手说：“根据这份全集规格，帮我初始化 Node.js 项目结构并生成 `AssignActorToPosition` 的核心逻辑。”**