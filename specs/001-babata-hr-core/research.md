# Research: BabataHR 技术调研

## 1. Event Sourcing 架构

### 决策
使用 **Event Sourcing** 作为核心数据管理架构。

### 理由
- **Temporal Traceability（时间旅行）**：所有变更作为事件存储，可重建任意时间点快照
- **不可变性**：事件只追加不修改，保证审计追溯
- **支持回滚**：通过反向事件实现回滚操作

### 替代方案评估
| 方案 | 优点 | 缺点 | 结论 |
|------|------|------|------|
| Event Sourcing | 完整审计、可回滚 | 实现复杂 | **选用** |
| 关系型 + 历史表 | 简单 | 查询复杂、难以处理循环 | 放弃 |
| 简单日志表 | 实现简单 | 缺少语义、难以重建 | 放弃 |

---

## 2. 技术栈选择

### 决策
| 组件 | 选择 |
|------|------|
| **语言** | TypeScript 5.x |
| **运行时** | Node.js 20+ |
| **框架** | Fastify（高性能） |
| **数据库** | PostgreSQL 15+ |
| **事件存储** | EventStoreDB 或 PostgreSQL 事件表 |
| **ORM** | Prisma |
| **测试** | Vitest + Jest |
| **CLI** | Commander.js |

### 理由
- TypeScript 提供类型安全，满足宪法要求的代码质量
- Fastify 高性能低开销，适合微服务架构
- PostgreSQL 成熟稳定，支持 JSON 存储和事件表设计
- Vitest 速度快，支持 TDD 工作流

### 替代方案评估
| 组件 | 替代 | 结论 |
|------|------|------|
| Python | 动态类型，类型安全不足 | 放弃 |
| Go | 缺少泛型，类型安全不足 | 放弃 |
| NestJS | 过于重量级 | 放弃 |
| Prisma | 类型安全、自动迁移 | **选用** |

---

## 3. 预算计算策略

### 决策
使用 **快照 + 增量计算** 策略。

### 理由
- 每次人/岗变动不是重新计算全局预算，而是计算该变动的增量
- 避免全量重算，提升性能
- 快照定期生成，支持快速校验

### 公式
```
NewTotalCost = OldTotalCost + ΔActorCost(新岗) - ΔActorCost(旧岗)
```

### 超标检测
```
IF NewTotalCost > Node.BudgetLimit THEN 挂起操作
```

---

## 4. 审批流路由策略

### 决策
采用 **ReportsTo 链式路由** + **代理人机制**。

### 理由
- 直线汇报是最常见的组织模式，v1 优先支持
- 代理人机制保证 ReportsTo 离线时审批不中断
- 符合 Zero-Orphan Policy：离职时必须指定代理人或转移审批

### 路由算法
```
1. 查找 Actor.ReportsTo
2. IF ReportsTo 存在且在线 THEN 路由至 ReportsTo
3. IF ReportsTo 不存在 OR 离线 THEN 路由至 Proxy
4. IF Proxy 不存在 THEN 路由至 ReportsTo.ReportsTo（向上追溯）
5. 超过 3 层追溯则挂起待人工介入
```

---

## 5. 安全策略

### 决策
| 策略 | 实现方式 |
|------|----------|
| 禁止硬编码 | 所有敏感配置走环境变量 |
| 输入验证 | 使用 Zod 进行运行时类型校验 |
| 审计日志 | 所有敏感操作记录事件 |
| 权限控制 | 基于 Intent 的 Policy 评估 |

---

## 6. TDD 实施策略

### 决策
遵循宪法 V. Test-Driven Development，强制 Red-Green-Refactor 循环。

### 实施方式
1. 每个功能先写**失败测试**（Red）
2. 实现最小代码通过测试（Green）
3. 重构优化（Refactor）
4. 测试覆盖率 ≥ 80%

### 测试分层
| 层级 | 工具 | 覆盖率目标 |
|------|------|-----------|
| 单元测试 | Vitest | 80%+ |
| 集成测试 | Vitest + Testcontainers | 核心路径 100% |
| 契约测试 | Pact 或 OpenAPI 验证 | API 100% |
