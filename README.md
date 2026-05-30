# 消息中间件配置管理服务

自研消息中间件配置管理服务，统一管理集群参数、队列配置、消费组规则、权限策略。

## 功能特性

- **集群管理**: 支持多类型消息集群（Kafka、RocketMQ、Pulsar、RabbitMQ）的统一管理
- **配置管理**: 集群参数、Topic配置、消费组配置、权限策略的集中管理
- **配置下发**: 支持单节点下发和批量集群同步
- **版本管理**: 配置版本快照、历史记录、版本对比、一键回滚
- **操作日志**: 完整的操作审计、变更记录、日志检索
- **权限控制**: RBAC角色权限体系、操作权限校验

## 技术栈

### 后端
- Node.js + Express
- TypeScript
- JWT 认证
- 内存数据存储（可扩展为PostgreSQL）

### 前端
- React 18 + TypeScript
- Vite
- Ant Design 5.0
- React Router v6
- Axios

## 快速开始

### 环境要求
- Node.js 18+
- npm 或 yarn

### 安装依赖

```bash
# 安装后端依赖
cd backend
npm install

# 安装前端依赖
cd ../frontend
npm install
```

### 启动服务

**启动后端服务 (端口 3001):**
```bash
cd backend
npm run dev
```

**启动前端服务 (端口 3000):**
```bash
cd frontend
npm run dev
```

### 访问应用

打开浏览器访问: http://localhost:3000

**默认账号:**
- 用户名: `admin`
- 密码: `admin123`

## 项目结构

```
.
├── backend/                 # 后端服务
│   ├── src/
│   │   ├── models/         # 数据模型
│   │   ├── routes/         # 路由接口
│   │   ├── services/       # 业务服务
│   │   ├── middleware/     # 中间件
│   │   ├── data/           # 数据存储
│   │   └── index.ts        # 入口文件
│   └── package.json
│
├── frontend/               # 前端应用
│   ├── src/
│   │   ├── pages/          # 页面组件
│   │   ├── components/     # 通用组件
│   │   ├── services/       # API服务
│   │   ├── types/          # 类型定义
│   │   └── main.tsx        # 入口文件
│   └── package.json
│
└── .trae/documents/        # 项目文档
    ├── PRD.md              # 产品需求文档
    └── technical-architecture.md  # 技术架构文档
```

## 主要功能模块

### 1. 仪表盘 (Dashboard)
- 集群状态概览
- 配置统计信息
- 最近下发记录

### 2. 集群管理
- 集群的增删改查
- 集群健康状态监控
- 节点管理

### 3. 配置管理
- Topic配置
- 消费组配置
- Broker参数配置
- 权限策略配置
- 配置版本管理
- 配置下发

### 4. 操作日志
- 操作审计记录
- 变更前后对比
- 多维度筛选查询

## API 接口

### 认证接口
- `POST /api/auth/login` - 用户登录
- `POST /api/auth/logout` - 用户登出
- `GET /api/auth/profile` - 获取用户信息

### 集群接口
- `GET /api/clusters` - 获取集群列表
- `POST /api/clusters` - 创建集群
- `PUT /api/clusters/:id` - 更新集群
- `DELETE /api/clusters/:id` - 删除集群

### 配置接口
- `GET /api/configs` - 获取配置列表
- `POST /api/configs` - 创建配置
- `PUT /api/configs/:id` - 更新配置
- `GET /api/configs/:id/versions` - 版本历史
- `POST /api/configs/:id/rollback` - 版本回滚
- `POST /api/configs/:id/deploy` - 配置下发

### 日志接口
- `GET /api/logs` - 操作日志列表

## 默认模拟数据

系统预置了以下模拟数据用于演示：
- 2个消息集群（Kafka、RocketMQ）
- 2个配置项（Topic、消费组）
- 1个配置版本历史
- 1条下发记录

## License

MIT
