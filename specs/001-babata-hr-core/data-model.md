# Data Model: BabataHR

## 领域实体

### Actor（员工）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | UUID | 主键 |
| name | string | 姓名 |
| email | string | 邮箱，唯一 |
| skill_tags | string[] | 技能标签 |
| status | enum | `active`, `inactive`, `onboarding`, `offboarding` |
| created_at | timestamp | 创建时间 |
| updated_at | timestamp | 更新时间 |

**关系**：
- 1 Actor → 1 Position（当前岗位，可为空）
- 1 Actor → N Event（变更历史）

---

### Position（岗位）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | UUID | 主键 |
| node_id | UUID | 所属组织节点 |
| role_id | UUID | 角色 ID |
| title | string | 岗位名称 |
| reports_to | UUID? | 上级汇报节点 UUID |
| proxy_id | UUID? | 代理人 UUID（ReportsTo 离线时代理审批） |
| status | enum | `vacant`, `occupied`, `archived` |
| created_at | timestamp | 创建时间 |
| updated_at | timestamp | 更新时间 |

**关系**：
- 1 Position → 1 Node
- 1 Position → 1 CompPackage（薪酬套包，可为空）
- N Position → 1 Position（reports_to 自关联）

---

### Node（组织节点）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | UUID | 主键 |
| name | string | 节点名称（部门/组名） |
| type | enum | `company`, `division`, `department`, `team` |
| parent_id | UUID? | 父节点 UUID |
| budget_limit | decimal | 年度预算上限 |
| hc_quota | int | 人员编制上限 |
| manager_id | UUID? | 管理者 Actor UUID |
| created_at | timestamp | 创建时间 |
| updated_at | timestamp | 更新时间 |

**关系**：
- 1 Node → N Node（parent_id 自关联）
- 1 Node → N Position
- 1 Node → N Actor（manager）

---

### CompPackage（薪酬套包）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | UUID | 主键 |
| name | string | 套包名称 |
| base_pay | decimal | 基本工资 |
| bonus_ratio | decimal | 奖金比例（0-1） |
| allowance | decimal | 补贴 |
| grade_band | string | 薪级（如 A1, B2） |
| annual_cost | decimal | 年成本（计算得出） |
| created_at | timestamp | 创建时间 |
| updated_at | timestamp | 更新时间 |

**计算公式**：
```
annual_cost = base_pay * 12 + base_pay * bonus_ratio + allowance * 12
```

---

### Intent（意图/变更请求）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | UUID | 主键 |
| type | enum | `assign`, `transfer`, `terminate`, `update_comp` |
| actor_id | UUID | 目标员工 |
| position_id | UUID? | 目标岗位（transfer/assign 时） |
| comp_package_id | UUID? | 薪酬套包 ID（update_comp 时） |
| reason | string | 变更原因 |
| status | enum | `pending`, `approved`, `rejected`, `executed`, `cancelled` |
| created_by | UUID | 创建者 |
| created_at | timestamp | 创建时间 |
| updated_at | timestamp | 更新时间 |

**关系**：
- 1 Intent → 1 Actor
- 1 Intent → N PolicyEvaluation

---

### Event（事件/变更记录）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | UUID | 主键 |
| intent_id | UUID | 关联 Intent |
| type | string | 事件类型 |
| payload | jsonb | 事件数据（不可变） |
| timestamp | timestamp | 事件发生时间 |
| metadata | jsonb | 附加元数据 |

**Event Type 枚举**：
- `ActorAssigned` — 员工入职分配
- `ActorTransferred` — 员工调岗
- `ActorTerminated` — 员工离职
- `CompPackageLinked` — 薪酬套包关联
- `BudgetExceeded` — 预算超标
- `ApprovalRedirected` — 审批重定向

**不可变性**：Event 表只有 INSERT，禁止 UPDATE/DELETE。

---

## 实体关系图

```
Company (Node)
  │
  ├── Division (Node)
  │     │
  │     ├── Department (Node)
  │     │     │
  │     │     ├── Team (Node)
  │     │     │     │
  │     │     │     ├── Position ──── occupied by ──── Actor
  │     │     │     │         │
  │     │     │     │         └── linked to ──── CompPackage
  │     │     │     │
  │     │     │     └── reports_to (链式向上)
  │     │     │
  │     │     └── Manager (Actor)
  │     │
  │     └── Manager (Actor)
  │
  └── Manager (Actor)

Intent ──triggered by──> PolicyEvaluation ──results in──> Event
```

---

## 索引设计

| 表 | 索引 | 用途 |
|----|------|------|
| actors | `(status)`, `(email)` | 按状态查询、邮箱唯一查询 |
| positions | `(node_id)`, `(reports_to)`, `(status)` | 组织查询、汇报链查询 |
| nodes | `(parent_id)`, `(type)` | 树形查询、类型查询 |
| events | `(actor_id, timestamp)`, `(type, timestamp)` | 员工历史、组织历史 |
| intents | `(actor_id, status)`, `(created_at)` | 审批流查询 |

---

## 验证规则

| 实体 | 规则 |
|------|------|
| Actor | email 唯一、status 符合枚举 |
| Position | reports_to 不能形成循环 |
| Node | parent_id 不能形成循环、budget_limit ≥ 0 |
| CompPackage | base_pay ≥ 0、bonus_ratio ∈ [0,1] |
| Intent | type 与关联字段必须匹配（如 type=transfer 则 position_id 必填） |
