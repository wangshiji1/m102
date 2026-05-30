# 消息中间件配置管理服务 - 技术架构文档

## 1. 技术选型

### 1.1 整体架构
- **架构风格**: 前后端分离 + 微服务架构
- **部署方式**: Docker + Kubernetes

### 1.2 后端技术栈
- **运行环境**: Node.js 18+
- **Web 框架**: NestJS (TypeScript)
- **ORM**: TypeORM / Prisma
- **数据库**: PostgreSQL 14+
- **缓存**: Redis 6+
- **认证**: JWT + RBAC
- **API 文档**: Swagger/OpenAPI 3.0

### 1.3 前端技术栈
- **构建工具**: Vite
- **前端框架**: React 18+
- **UI 组件库**: Ant Design 5.0
- **状态管理**: Redux Toolkit
- **路由**: React Router v6
- **图表**: ECharts
- **HTTP 客户端**: Axios
- **TypeScript**: 5.0+

### 1.4 开发规范
- **代码规范**: ESLint + Prettier
- **Git 规范**: Conventional Commits
- **文档规范**: Markdown + API 文档自动生成

## 2. 系统架构

### 2.1 整体架构图

```mermaid
graph TD
    A["用户端"] --> B["API Gateway"]
    B --> C["认证授权模块"]
    C --> D["配置管理服务"]
    
    subgraph "配置管理服务"
        D1["集群管理模块"]
        D2["配置下发模块"]
        D3["版本管理模块"]
        D4["集群同步模块"]
        D5["权限校验模块"]
        D6["操作日志模块"]
    end
    
    D --> E["消息中间件集群"]
    D --> F["数据库"]
    D --> G["缓存"]
    
    style D1 style="fill:#4f46e5,color:#fff"
    style D2 style="fill:#4f46e5,color:#fff"
    style D3 style="fill:#4f46e5,color:#fff"
    style D4 style="fill:#4f46e5,color:#fff"
    style D5 style="fill:#4f46e5,color:#fff"
    style D6 style="fill:#4f46e5,color:#fff"
```

### 2.2 模块划分

| 模块名称 | 职责描述 |
|---------|---------|
| 集群管理模块 | 集群节点的增删改查、健康检查、分组管理 |
| 配置下发模块 | 配置生成、单节点下发、批量同步、状态追踪 |
| 版本管理模块 | 版本快照、历史记录、版本对比、版本回滚 |
| 权限校验模块 | 用户认证、角色管理、权限控制 |
| 操作日志模块 | 操作记录、变更审计、日志查询 |

## 3. 数据库设计

### 3.1 核心数据表

#### 3.1.1 集群表 (clusters)

| 字段名 | 类型 | 说明 |
|--------|------|------|
| id | uuid | 主键 |
| name | varchar(100) | 集群名称 |
| type | varchar(50) | 集群类型 (Kafka/RocketMQ/Pulsar) |
| status | varchar(20) | 集群状态 |
| config | jsonb | 集群配置 |
| created_at | timestamp | 创建时间 |
| updated_at | timestamp | 更新时间 |

#### 3.1.2 节点表 (nodes)

| 字段名 | 类型 | 说明 |
|--------|------|------|
| id | uuid | 主键 |
| cluster_id | uuid | 集群ID |
| name | varchar(100) | 节点名称 |
| host | varchar(255) | 主机地址 |
| port | int | 端口 |
| status | varchar(20) | 节点状态 |
| created_at | timestamp | 创建时间 |

#### 3.1.3 配置表 (configs)

| 字段名 | 类型 | 说明 |
|--------|------|------|
| id | uuid | 主键 |
| cluster_id | uuid | 集群ID |
| type | varchar(50) | 配置类型 (broker/topic/consumer/acl) |
| name | varchar(100) | 配置名称 |
| content | jsonb | 配置内容 |
| version | int | 版本号 |
| created_at | timestamp | 创建时间 |

#### 3.1.4 配置版本表 (config_versions)

| 字段名 | 类型 | 说明 |
|--------|------|------|
| id | uuid | 主键 |
| config_id | uuid | 配置ID |
| version | int | 版本号 |
| content | jsonb | 配置快照 |
| created_by | uuid | 创建人 |
| created_at | timestamp | 创建时间 |
| description | text | 版本说明 |

#### 3.1.5 下发记录表 (deploy_records)

| 字段名 | 类型 | 说明 |
|--------|------|------|
| id | uuid | 主键 |
| config_id | uuid | 配置ID |
| node_id | uuid | 节点ID |
| status | varchar(20) | 下发状态 |
| created_by | uuid | 操作人 |
| created_at | timestamp | 下发时间 |
| result | text | 下发结果 |

#### 3.1.6 用户表 (users)

| 字段名 | 类型 | 说明 |
|--------|------|------|
| id | uuid | 主键 |
| username | varchar(50) | 用户名 |
| password_hash | varchar(255) | 密码哈希 |
| email | varchar(100) | 邮箱 |
| role | varchar(20) | 角色 |
| created_at | timestamp | 创建时间 |

#### 3.1.7 操作日志表 (operation_logs)

| 字段名 | 类型 | 说明 |
|--------|------|------|
| id | uuid | 主键 |
| user_id | uuid | 操作人 |
| operation | varchar(50) | 操作类型 |
| resource_type | varchar(50) | 资源类型 |
| resource_id | uuid | 资源ID |
| before_data | jsonb | 变更前数据 |
| after_data | jsonb | 变更后数据 |
| created_at | timestamp | 操作时间 |
| ip_address | varchar(50) | IP地址 |

## 4. API 接口设计

### 4.1 认证接口

| 接口 | 方法 | 说明 |
|------|------|------|
| /api/auth/login | POST | 用户登录 |
| /api/auth/logout | POST | 用户登出 |
| /api/auth/refresh | POST | 刷新Token |

### 4.2 集群管理接口

| 接口 | 方法 | 说明 |
|------|------|------|
| /api/clusters | GET | 获取集群列表 |
| /api/clusters | POST | 创建集群 |
| /api/clusters/:id | GET | 获取集群详情 |
| /api/clusters/:id | PUT | 更新集群 |
| /api/clusters/:id | DELETE | 删除集群 |
| /api/clusters/:id/health | GET | 集群健康检查 |

### 4.3 配置管理接口

| 接口 | 说明 |
|------|------|
| /api/configs | GET, POST | 配置列表、创建 |
| /api/configs/:id | GET, PUT, DELETE | 配置详情、更新、删除 |
| /api/configs/:id/versions | GET | 版本历史 |
| /api/configs/:id/versions/:version | GET | 获取指定版本 |
| /api/configs/:id/rollback | POST | 版本回滚 |
| /api/configs/:id/deploy | POST | 配置下发 |

### 4.4 操作日志接口

| 接口 | 方法 | 说明 |
|------|------|------|
| /api/logs | GET | 操作日志列表 |
| /api/logs/:id | GET | 日志详情 |

## 5. 核心业务流程

### 5.1 配置下发流程

```mermaid
sequenceDiagram
    participant User as 用户
    participant Server as 配置服务
    participant DB as 数据库
    participant MQ as 消息集群

    User->>Server: 提交配置变更
    Server->>Server: 权限校验
    Server->>DB: 保存配置新版本
    Server->>Server: 生成版本快照
    Server->>MQ: 下发配置
    alt 下发成功
        MQ-->>Server: 返回成功
        Server->>DB: 更新下发状态
    else 下发失败
        MQ-->>Server: 返回失败
        Server->>DB: 记录失败原因
        Server->>Server: 触发重试机制
    end
    Server-->>User: 返回结果
```

### 5.2 版本回滚流程

```mermaid
sequenceDiagram
    participant User
    participant Server
    participant DB
    participant MQ

    User->>Server: 请求版本回滚
    Server->>DB: 查询历史版本
    Server->>Server: 权限校验
    Server->>DB: 创建新版本(回滚)
    Server->>MQ: 下发历史配置
    MQ-->>Server: 下发结果
    Server->>DB: 记录操作日志
    Server-->>User: 返回结果
```

## 6. 部署架构

### 6.1 开发环境
- Node.js 18+
- PostgreSQL 14+
- Redis 6+
- Docker Desktop

### 6.2 生产环境
- Kubernetes 集群
- PostgreSQL 主从复制
- Redis 集群
- Nginx 反向代理
