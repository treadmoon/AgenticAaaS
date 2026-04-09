# Quickstart: BabataHR

## 环境准备

### 依赖

- Node.js 20+
- PostgreSQL 15+
- pnpm 8+

### 安装

```bash
pnpm install
```

### 环境变量

```bash
cp .env.example .env
# 编辑 .env 填入数据库连接等信息
```

```env
DATABASE_URL=postgresql://user:pass@localhost:5432/babatahr
EVENT_STORE_URL=postgresql://user:pass@localhost:5432/babatahr_events
LOG_LEVEL=info
PORT=3000
```

### 数据库初始化

```bash
# 运行 Prisma 迁移
pnpm prisma migrate dev --name init

# 生成 Prisma Client
pnpm prisma generate
```

### 启动开发服务器

```bash
pnpm dev
```

API 服务将在 `http://localhost:3000` 启动。

---

## 快速验证

### 健康检查

```bash
curl http://localhost:3000/health
```

响应：
```json
{
  "status": "ok",
  "timestamp": "2026-04-06T10:00:00Z"
}
```

---

## 核心流程示例

### 1. 创建组织架构

```bash
# 创建 Node（部门）
curl -X POST http://localhost:3000/api/v1/nodes \
  -H "Content-Type: application/json" \
  -d '{
    "name": "技术部",
    "type": "division",
    "budget_limit": 5000000,
    "hc_quota": 50
  }'
```

### 2. 创建岗位

```bash
# 创建 Position
curl -X POST http://localhost:3000/api/v1/positions \
  -H "Content-Type: application/json" \
  -d '{
    "title": "高级工程师",
    "node_id": "<node_uuid>",
    "reports_to": null
  }'
```

### 3. 创建员工

```bash
# 创建 Actor
curl -X POST http://localhost:3000/api/v1/actors \
  -H "Content-Type: application/json" \
  -d '{
    "name": "张三",
    "email": "zhangsan@babata.com",
    "skill_tags": ["typescript", "nodejs"]
  }'
```

### 4. 员工入职分配

```bash
# AssignActorToPosition
curl -X POST http://localhost:3000/api/v1/intents \
  -H "Content-Type: application/json" \
  -d '{
    "type": "assign",
    "actor_id": "<actor_uuid>",
    "position_id": "<position_uuid>",
    "reason": "新员工入职",
    "created_by": "<admin_uuid>"
  }'
```

### 5. 查询组织快照

```bash
# 查询当前组织架构
curl "http://localhost:3000/api/v1/snapshots"

# 查询历史时间点
curl "http://localhost:3000/api/v1/snapshots?as_of=2026-01-01T00:00:00Z"
```

### 6. 员工离职

```bash
# TerminateRelationship
curl -X POST http://localhost:3000/api/v1/intents \
  -H "Content-Type: application/json" \
  -d '{
    "type": "terminate",
    "actor_id": "<actor_uuid>",
    "exit_type": "voluntary",
    "reason": "个人发展",
    "created_by": "<admin_uuid>"
  }'
```

---

## 测试

### 运行所有测试

```bash
pnpm test
```

### 运行单元测试

```bash
pnpm test:unit
```

### 运行集成测试

```bash
pnpm test:integration
```

### TDD 模式（监视文件变化）

```bash
pnpm test:watch
```

---

## 项目结构

```
babata-hr/
├── src/
│   ├── models/          # Prisma 模型定义
│   ├── services/        # 业务逻辑
│   │   ├── actor.service.ts
│   │   ├── position.service.ts
│   │   ├── node.service.ts
│   │   ├── intent.service.ts   # Intent 评估和执行
│   │   ├── event.service.ts   # 事件溯源
│   │   └── budget.service.ts  # 预算计算
│   ├── api/
│   │   └── routes/      # Fastify 路由
│   ├── policies/        # Policy 评估逻辑
│   └── lib/
│       ├── errors.ts    # 自定义错误
│       └── validation.ts # Zod 校验
├── prisma/
│   └── schema.prisma    # 数据库 schema
├── tests/
│   ├── unit/
│   ├── integration/
│   └── contracts/       # 契约测试
└── contracts/           # API 契约文档
```

---

## 常见问题

### Q: 预算超标时会发生什么？

A: 系统会返回 `BUDGET_EXCEEDED` 错误，Intent 状态变为 `pending`，需要人工审批通过后才能执行。

### Q: 如何处理员工是唯一管理者的情况？

A: 系统会返回 `ORPHAN_DETECTED` 错误，要求先指定临时管理者才能继续离职流程。

### Q: 如何查询历史数据？

A: 使用 `/api/v1/snapshots?as_of=<timestamp>` 查询任意时间点的组织快照，或使用 `/api/v1/actors/{id}/history` 查询员工的变更历史。
