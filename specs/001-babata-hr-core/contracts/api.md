# API Contracts: BabataHR

## 概述

本目录定义 BabataHR 系统的外部接口契约。所有 API遵循以下通用规范。

---

## 通用规范

### 认证
所有请求需要携带 `Authorization: Bearer <token>` 头。

### 错误响应格式
```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human readable message",
    "details": {}
  }
}
```

### 错误码
| 错误码 | 说明 |
|--------|------|
| `ACTOR_NOT_FOUND` | 员工不存在 |
| `POSITION_NOT_FOUND` | 岗位不存在 |
| `POSITION_OCCUPIED` | 岗位已被占用 |
| `BUDGET_EXCEEDED` | 预算超标 |
| `CYCLE_DETECTED` | 检测到循环引用 |
| `ORPHAN_DETECTED` | 会产生孤儿节点 |
| `UNAUTHORIZED` | 未授权 |
| `VALIDATION_ERROR` | 参数校验失败 |

---

## 工具接口

### 1. AssignActorToPosition

**描述**：将员工分配到指定岗位，建立人岗关联。

**请求**：
```json
POST /api/v1/intents
{
  "type": "assign",
  "actor_id": "uuid",
  "position_id": "uuid",
  "reason": "新员工入职",
  "created_by": "uuid"
}
```

**成功响应** (201)：
```json
{
  "data": {
    "intent_id": "uuid",
    "status": "executed",
    "event": {
      "id": "uuid",
      "type": "ActorAssigned",
      "timestamp": "2026-04-06T10:00:00Z",
      "payload": {
        "actor_id": "uuid",
        "position_id": "uuid",
        "position_title": "高级工程师",
        "node_name": "技术部-后端组"
      }
    },
    "warnings": []
  }
}
```

**警告响应** (200)：
```json
{
  "data": {
    "intent_id": "uuid",
    "status": "executed",
    "event": { ... },
    "warnings": [
      {
        "code": "COMPENSATION_NOT_SET",
        "message": "岗位薪酬套包未关联"
      }
    ]
  }
}
```

**错误响应** (409)：
```json
{
  "error": {
    "code": "POSITION_OCCUPIED",
    "message": "岗位已被其他员工占用",
    "details": {
      "occupied_by": {
        "actor_id": "uuid",
        "name": "张三"
      }
    }
  }
}
```

---

### 2. TerminateRelationship

**描述**：终止员工与组织的所有关联，处理离职流程。

**请求**：
```json
POST /api/v1/intents
{
  "type": "terminate",
  "actor_id": "uuid",
  "exit_type": "voluntary",
  "reason": "个人发展",
  "proxy_id": "uuid",
  "created_by": "uuid"
}
```

**exit_type 枚举**：
- `voluntary` — 主动离职
- `involuntary` — 被动离职
- `retirement` — 退休

**成功响应** (201)：
```json
{
  "data": {
    "intent_id": "uuid",
    "status": "executed",
    "event": {
      "id": "uuid",
      "type": "ActorTerminated",
      "timestamp": "2026-04-06T10:00:00Z",
      "payload": {
        "actor_id": "uuid",
        "exit_type": "voluntary",
        "terminated_at": "2026-04-06T10:00:00Z",
        "permissions_revoked": 15,
        "pending_approvals_redirected": 3
      }
    }
  }
}
```

**阻断响应** (409)：
```json
{
  "error": {
    "code": "ORPHAN_DETECTED",
    "message": "该员工是唯一管理者，离职会留下孤儿节点",
    "details": {
      "managed_nodes": [
        {
          "node_id": "uuid",
          "name": "后端组",
          "alternatives": [
            { "actor_id": "uuid", "name": "李四", "suggestion": "指定为临时管理者" }
          ]
        }
      ]
    }
  }
}
```

---

### 3. LinkCompPackageToPosition

**描述**：为岗位关联薪酬套包，锁定预算。

**请求**：
```json
POST /api/v1/intents
{
  "type": "link_comp",
  "position_id": "uuid",
  "comp_package_id": "uuid",
  "reason": "岗位定薪",
  "created_by": "uuid"
}
```

**成功响应** (201)：
```json
{
  "data": {
    "intent_id": "uuid",
    "status": "executed",
    "event": {
      "id": "uuid",
      "type": "CompPackageLinked",
      "payload": {
        "position_id": "uuid",
        "comp_package_id": "uuid",
        "annual_cost": 240000,
        "node_budget_remaining": 560000
      }
    },
    "budget_check": {
      "within_limit": true,
      "utilization": "30%"
    }
  }
}
```

**阻断响应** (409)：
```json
{
  "error": {
    "code": "BUDGET_EXCEEDED",
    "message": "关联后 Node 年度预算将超出限制",
    "details": {
      "current_utilization": "85%",
      "projected_utilization": "115%",
      "excess_amount": 60000
    }
  }
}
```

---

### 4. QueryOrganizationSnapshot

**描述**：查询指定时间点的组织架构快照。

**请求**：
```
GET /api/v1/snapshots?as_of=2026-03-01T00:00:00Z
```

**成功响应** (200)：
```json
{
  "data": {
    "as_of": "2026-03-01T00:00:00Z",
    "nodes": [
      {
        "id": "uuid",
        "name": "技术部",
        "type": "division",
        "parent_id": "uuid",
        "actors": [
          {
            "id": "uuid",
            "name": "张三",
            "position": "高级工程师",
            "status": "active"
          }
        ]
      }
    ],
    "positions": [
      {
        "id": "uuid",
        "title": "高级工程师",
        "node_id": "uuid",
        "occupied_by": "uuid",
        "status": "occupied"
      }
    ]
  }
}
```

---

### 5. QueryActorHistory

**描述**：查询员工的完整变更历史。

**请求**：
```
GET /api/v1/actors/{actor_id}/history?from=2025-01-01&to=2026-12-31
```

**成功响应** (200)：
```json
{
  "data": {
    "actor_id": "uuid",
    "actor_name": "张三",
    "events": [
      {
        "id": "uuid",
        "type": "ActorAssigned",
        "timestamp": "2025-03-15T09:00:00Z",
        "payload": {
          "position_id": "uuid",
          "position_title": "工程师"
        }
      },
      {
        "id": "uuid",
        "type": "ActorTransferred",
        "timestamp": "2026-01-10T14:00:00Z",
        "payload": {
          "from_position": "uuid",
          "to_position": "uuid",
          "to_position_title": "高级工程师"
        }
      }
    ]
  }
}
```

---

## 数据校验规则

| 字段 | 规则 |
|------|------|
| actor_id | 必须是存在的 UUID |
| position_id | 必须是存在的 UUID |
| exit_type | 必须是枚举值之一 |
| reason | 最大 500 字符 |
| proxy_id | 如果提供，必须是存在的 Actor UUID |
