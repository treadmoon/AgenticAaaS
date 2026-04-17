# BabataHR 启动指南

BabataHR 是一个基于事件溯源架构的智能组织管理系统。

## 前置要求

- **Node.js** >= 20.0.0
- **PostgreSQL** >= 14（两个数据库：一个主库，一个事件存储库）
- **pnpm**（推荐）或 npm

## 1. 环境配置

```bash
# 复制环境变量模板
cp .env.example .env
```

编辑 `.env` 文件，配置数据库连接：

```env
DATABASE_URL=postgresql://user:password@localhost:5432/babatahr
EVENT_STORE_URL=postgresql://user:password@localhost:5432/babatahr_events
PORT=3000
NODE_ENV=development
```

> **注意**：需要分别创建 `babatahr` 和 `babatahr_events` 两个数据库。

## 2. 安装依赖

```bash
pnpm install
```

## 3. 生成 Prisma 客户端

```bash
pnpm prisma generate
```

## 4. 运行数据库迁移

```bash
pnpm prisma migrate dev
```

这会根据 `prisma/schema.prisma` 创建所有数据表。

## 5. 启动开发服务器

```bash
pnpm dev
```

API 服务将在 `http://localhost:3000` 启动。

## 常用命令

| 命令 | 说明 |
|------|------|
| `pnpm dev` | 启动开发服务器（热重载） |
| `pnpm build` | 构建生产版本 |
| `pnpm start` | 运行生产版本 |
| `pnpm test` | 运行所有测试 |
| `pnpm test:unit` | 运行单元测试 |
| `pnpm test:integration` | 运行集成测试 |
| `pnpm lint` | 代码检查 |
| `pnpm lint:fix` | 自动修复代码问题 |
| `pnpm prisma studio` | 打开 Prisma Studio（数据库 GUI） |
| `pnpm cli` | 运行 CLI 工具 |

## API 路由

启动后访问 `http://localhost:3000`：

- `/api/actors` - 演员/员工管理
- `/api/positions` - 职位管理
- `/api/nodes` - 组织节点管理
- `/api/intents` - 意图（变更申请）管理
- `/api/snapshots` - 快照查询

详细 API 文档可查看 `src/api/routes/` 下的各路由文件。

## 测试

```bash
# 运行所有测试
pnpm test

# 监听模式运行测试
pnpm test:watch

# 只跑单元测试
pnpm test:unit

# 只跑集成测试
pnpm test:integration
```

当前状态：
- 单元测试：604 个通过
- 集成测试：118 个（需要正确的测试数据库配置）

## 项目结构

```
babata-hr/
├── prisma/
│   └── schema.prisma    # 数据库模型和迁移
├── src/
│   ├── api/
│   │   ├── routes/      # API 路由
│   │   ├── middleware/  # 中间件
│   │   └── index.ts     # API 入口
│   ├── services/        # 业务逻辑
│   ├── models/          # 数据模型
│   ├── policies/        # 策略检查（零孤儿、循环检测、预算）
│   ├── lib/             # 工具库
│   └── cli/             # CLI 命令
├── tests/
│   ├── unit/            # 单元测试
│   └── integration/     # 集成测试
└── .env.example         # 环境变量模板
```

## 数据库

BabataHR 使用两个 PostgreSQL 数据库：

1. **主库** (`DATABASE_URL`) - 存储组织结构、职位、人员等实体
2. **事件库** (`EVENT_STORE_URL`) - 存储所有变更事件（事件溯源）

## 下一步

- 查看 `src/api/routes/` 了解 API 端点详情
- 查看 `src/cli/index.ts` 了解 CLI 用法
- 运行 `pnpm prisma studio` 通过 GUI 查看和编辑数据
