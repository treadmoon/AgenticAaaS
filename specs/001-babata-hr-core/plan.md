# Implementation Plan: BabataHR

**Branch**: `001-babata-hr-core` | **Date**: 2026-04-06 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-babata-hr-core/spec.md`

---

## Summary

BabataHR 是一个基于 Agentic 的组织管理系统，核心遵循 **Intent-Driven** 架构。所有组织变更（入职、调岗、离职）必须通过 Intent 发起，经 Policy 评估后执行，生成不可变 Event 记录。

**技术方案**：TypeScript + Node.js + Fastify + PostgreSQL + Prisma + Event Sourcing

---

## Technical Context

| 组件 | 选择 |
|------|------|
| **Language/Version** | TypeScript 5.x |
| **Primary Dependencies** | Fastify, Prisma, Zod |
| **Storage** | PostgreSQL 15+ |
| **Testing** | Vitest |
| **Target Platform** | Linux server |
| **Project Type** | Web Service + CLI |
| **Performance Goals** | Intent 执行 < 5s，快照查询 < 10s |
| **Scale/Scope** | 1000+ 并发用户 |

**Constraints**：
- 预算超标必须挂起，不自动通过
- 所有变更必须生成 Event，不可物理删除
- 离职必须处理孤儿节点问题

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| 原则 | 检查结果 | 状态 |
|------|----------|------|
| I. Intent-Based Change | 所有 API 通过 Intent 发起 | ✅ 通过 |
| II. Zero-Orphan Policy | 离职检测孤儿节点 | ✅ 通过 |
| III. Temporal Traceability | Event Sourcing 架构 | ✅ 通过 |
| IV. Cost-Awareness | 预算实时计算 | ✅ 通过 |
| V. Test-Driven Development | TDD 强制，Vitest | ✅ 通过 |
| VI. API Contract First | contracts/ 定义完整 | ✅ 通过 |
| VII. No Hardcoded Secrets | 环境变量注入 | ✅ 通过 |
| VIII. Documentation Required | README + quickstart.md | ✅ 通过 |

**结论**：无宪法违规，可继续实施。

---

## Project Structure

### Documentation (this feature)

```text
specs/001-babata-hr-core/
├── plan.md              # 本文件
├── research.md          # 技术调研
├── data-model.md        # 数据模型
├── quickstart.md        # 快速上手
├── contracts/           # API 契约
│   └── api.md
└── tasks.md            # 任务分解（下阶段生成）
```

### Source Code (repository root)

```text
babata-hr/
├── src/
│   ├── models/
│   │   └── index.ts           # Prisma Client 导出
│   ├── services/
│   │   ├── actor.service.ts    # 员工服务
│   │   ├── position.service.ts   # 岗位服务
│   │   ├── node.service.ts      # 组织节点服务
│   │   ├── intent.service.ts    # Intent 评估与执行
│   │   ├── event.service.ts     # 事件溯源
│   │   ├── budget.service.ts    # 预算计算
│   │   └── policy.service.ts    # Policy 评估
│   ├── api/
│   │   ├── index.ts            # Fastify 实例
│   │   └── routes/
│   │       ├── actors.ts
│   │       ├── positions.ts
│   │       ├── nodes.ts
│   │       ├── intents.ts
│   │       └── snapshots.ts
│   ├── policies/
│   │   ├── zero-orphan.policy.ts
│   │   ├── budget.policy.ts
│   │   └── cycle-detection.policy.ts
│   ├── lib/
│   │   ├── errors.ts
│   │   ├── validation.ts
│   │   └── event-store.ts
│   └── cli/
│       └── index.ts
├── prisma/
│   └── schema.prisma
├── tests/
│   ├── unit/
│   ├── integration/
│   └── fixtures/
└── contracts/
    └── api.md
```

**Structure Decision**: TypeScript 单项目结构，src/services 按领域分离，API 层统一管理路由。

---

## Implementation Phases

### Phase 1: Foundation（基础设施）

1. 初始化 Node.js + TypeScript 项目
2. 配置 Prisma + PostgreSQL
3. 配置 Vitest 测试框架
4. 实现 Prisma schema（Actor, Position, Node, CompPackage, Intent, Event）
5. 实现 Event Store 基础设施

### Phase 2: Core Services（核心服务）

6. Actor Service — CRUD + 状态管理
7. Position Service — CRUD + reports_to 链式查询
8. Node Service — 树形结构 + BudgetBucket
9. CompPackage Service — 薪酬套包 + 年度成本计算

### Phase 3: Intent & Policy（意图与策略）

10. Intent Service — 创建、评估、Event 生成
11. Zero-Orphan Policy — 孤儿节点检测
12. Budget Policy — 预算超支检测
13. Cycle Detection Policy — 循环引用检测

### Phase 4: API & Integration（API 与集成）

14. Fastify RESTful 端点
15. 认证中间件
16. CLI 工具

### Phase 5: Testing & Polish（测试与收尾）

17. 单元测试（Services + Policies）
18. 集成测试（API 端到端）
19. 文档完善

---

## Key Technical Decisions

| 决策 | 选择 | 理由 |
|------|------|------|
| 事件存储 | Event Sourcing | 支持 Temporal Traceability、不可变满足审计 |
| ORM | Prisma | TypeScript 类型安全、自动迁移 |
| Web 框架 | Fastify | 高性能、内置验证、插件系统 |
| 测试框架 | Vitest | 速度快、TDD 支持好 |

---

## Dependencies

```json
{
  "dependencies": {
    "@prisma/client": "^5.0",
    "fastify": "^4.0",
    "zod": "^3.0",
    "uuid": "^9.0",
    "commander": "^11.0"
  },
  "devDependencies": {
    "typescript": "^5.0",
    "vitest": "^1.0",
    "prisma": "^5.0",
    "@types/node": "^20.0"
  }
}
```

---

## Complexity Tracking

> 本计划无宪法违规，无需复杂度追踪。
