# Feature Specification: BabataHR - 组织管理系统

**Feature Branch**: `001-babata-hr-core`
**Created**: 2026-04-05
**Status**: Draft
**Input**: 基于 agentic-hr-system-spec.md 内容正规化

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - 员工入职分配 (Priority: P1)

作为 HR 管理员，当新员工入职时，我可以将该员工（Actor）分配到特定岗位（Position），系统自动建立汇报线和继承岗位权限。

**Why this priority**: 这是系统最核心的操作，是所有其他功能的基础。没有入职分配就没有组织管理。

**Independent Test**: 可以通过调用 `AssignActorToPosition` 工具，独立验证人岗关联建立、权限继承和汇报线生成。

**Acceptance Scenarios**:

1. **Given** 系统中存在一个空岗 Position-A，**When** HR 调用 AssignActorToPosition(员工-A, Position-A)，**Then** 系统建立员工-A 与 Position-A 的关联，并生成汇报链
2. **Given** 员工-A 已分配到 Position-A，**When** HR 调用 AssignActorToPosition(员工-A, Position-B)，**Then** 系统断开原关联，建立新关联，汇报链更新
3. **Given** Position-A 的薪资套包 CompPackage-1 未关联，**When** 尝试分配员工到 Position-A，**Then** 系统允许操作，但标记"薪酬未锁定"警告

---

### User Story 2 - 员工离职处理 (Priority: P1)

作为 HR 管理员，当员工离职时，我触发 TerminateRelationship，系统自动回收所有权限、转移待处理审批流，并确保无孤儿节点。

**Why this priority**: 离职是敏感操作，必须确保权限回收完整、审批不断链，符合 Zero-Orphan Policy。

**Independent Test**: 可以通过调用 `TerminateRelationship` 工具，独立验证权限回收、审批转移和离职记录生成。

**Acceptance Scenarios**:

1. **Given** 员工-A 关联 Position-A 且有 3 个待处理审批，**When** HR 调用 TerminateRelationship(员工-A, "主动离职")，**Then** 系统断开所有关联、生成离职事件、审批流自动转移至 Position-A 的代理人和 ReportsTo
2. **Given** 员工-A 是某节点的唯一管理者，**When** 触发离职，**Then** 系统挂起操作，要求指定临时接管人（Zero-Orphan Policy）
3. **Given** 员工-A 已离职，**When** 尝试对其执行任何组织操作，**Then** 系统拒绝并返回"员工已离职"错误

---

### User Story 3 - 调岗变动 (Priority: P2)

作为 HR 管理员，当员工需要调岗时，我发起调岗请求，系统计算对预算的影响（Cost-Awareness），并在超标时挂起请求。

**Why this priority**: 调岗涉及成本计算，是 Cost-Awareness 原则的核心场景，需要实时反馈预算影响。

**Independent Test**: 可以通过发起调岗请求，独立验证预算计算、汇报线更新和新权限生效。

**Acceptance Scenarios**:

1. **Given** 员工-A 在 Position-A（月薪 10K），Position-B（月薪 15K），**When** 发起调岗 Position-A → Position-B，**Then** 系统实时计算新增成本 5K/月，对比 Node 预算限额
2. **Given** 调岗后 Node-B 预算超标，**When** 发起调岗，**Then** 系统挂起操作，返回"预算超标，需人工审批"
3. **Given** 调岗审批通过，**When** 系统执行调岗，**Then** 自动更新汇报线、权限继承链和成本归因

---

### User Story 4 - 组织架构查询 (Priority: P2)

作为管理员或 Agent，我可以查询任意时刻的组织架构快照，支持时间旅行（Temporal Traceability）。

**Why this priority**: 满足审计需求，支持任意时间点回溯，是 Temporal Traceability 原则的直接体现。

**Independent Test**: 可以通过查询接口，独立验证历史快照重建和组织状态变更记录。

**Acceptance Scenarios**:

1. **Given** 系统记录了 2024-01-01 至 2024-06-01 的所有变动事件，**When** 查询 2024-03-15 的组织架构，**Then** 返回该时间点的完整组织快照
2. **Given** 某员工在 2024-05-01 离职，**When** 查询该员工 2024-04-01 的状态，**Then** 返回"在职"状态和当时岗位

---

### User Story 5 - 薪酬套包管理 (Priority: P3)

作为 HR 管理员，我可以为岗位关联薪酬套包，系统锁定该岗位的预算额度。

**Why this priority**: 薪酬套包是预算控制的基础，但可以在组织基本框架建立后再实现。

**Independent Test**: 可以通过 LinkCompPackageToPosition 工具，独立验证预算锁定和超支检测。

**Acceptance Scenarios**:

1. **Given** Position-A 未关联薪酬套包，**When** 调用 LinkCompPackageToPosition(Position-A, CompPackage-标准版)，**Then** Position-A 锁定预算，系统记录关联事件
2. **Given** CompPackage-1 的年成本 120K，Node-B 预算限额 100K，**When** 尝试关联，**Then** 系统挂起并返回"超额 20K"

---

### Edge Cases

- 当员工同时是多个节点的代理人时，离职处理顺序如何？（默认：按组织层级从低到高处理）
- 当预算桶在调岗期间被修改时，系统应基于变动发起时的快照计算还是实时计算？（基于快照计算）
- 当组织合并导致循环汇报线时，系统如何检测？（检测到后拒绝合并操作）

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: 系统 MUST 支持通过 Intent 发起所有组织变更（入职、调岗、离职）
- **FR-002**: 系统 MUST 在员工入职时自动建立人岗关联，并生成汇报链
- **FR-003**: 系统 MUST 在员工离职时回收所有关联权限（Zero-Orphan Policy）
- **FR-004**: 系统 MUST 在离职时自动转移待处理审批流至 ReportsTo 或指定代理人
- **FR-005**: 系统 MUST 在员工离职时生成不可变的事件记录（Temporal Traceability）
- **FR-006**: 系统 MUST 支持按时间点查询组织架构快照
- **FR-007**: 系统 MUST 在涉及薪酬变动时实时计算 BudgetBucket 影响
- **FR-008**: 系统 MUST 在预算超标时挂起操作并请求人工干预
- **FR-009**: 系统 MUST 支持为岗位关联薪酬套包（CompPackage）
- **FR-010**: 系统 MUST 拒绝会导致孤儿节点的操作（Zero-Orphan Policy）

### Key Entities

- **Actor（员工）**: 代表自然人，属性包括 UUID、SkillTags、CurrentPosition、Status（在职/离职/休假）
- **Position（岗位）**: 代表坑位，属性包括 NodeID、RoleID、CompPackageID、ReportsTo
- **Node（组织节点）**: 代表部门/组，属性包括 ParentID、BudgetLimit、HC_Quota、ManagerID
- **CompPackage（薪酬套包）**: 代表薪资配置，属性包括 BasePay、BonusRatio、Allowance、GradeBand
- **Intent（意图）**: 代表变更请求，包含变更类型、目标实体、期望值和触发者
- **Event（事件）**: 代表不可变变更记录，用于事件溯源

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 员工入职分配操作可在 30 秒内完成（包括汇报线生成）
- **SC-002**: 离职处理可在 60 秒内完成（包括权限回收和审批转移），无孤儿节点残留
- **SC-003**: 调岗的预算计算响应时间 < 5 秒，支持实时反馈
- **SC-004**: 组织架构历史查询可在 10 秒内返回任意时间点快照（跨度 1 年以内）
- **SC-005**: 100% 的组织变更生成不可变事件记录，支持 100% 审计追溯
- **SC-006**: 预算超标操作 100% 被拦截或挂起，无超预算审批自动通过

---

## Assumptions

- 用户拥有稳定的网络连接，系统为微服务架构
- 外部身份提供商（飞书/GitHub）可用，系统依赖其作为身份源
- v1.0 支持单租户模式，多租户在后续版本考虑
- 预算周期为自然年度，预算重置在每年 1 月 1 日
- 审批流使用直线汇报作为默认路由，虚线汇报（矩阵管理）在 v2.0 实现
- 系统使用 Event Sourcing 作为核心架构，数据存储支持事件回放

---

## Clarifications

- Q: 审批失败时的回滚策略？ → A: 回滚至"待人工介入"状态 — 审批流暂停，等待人工处理
- Q: 预算超标的处理流程？ → A: 不允许突破预算上限 — 必须调整方案（如换人、调岗）后才能执行
