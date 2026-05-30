import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcryptjs';
import { Cluster, Config, ConfigVersion, DeployRecord, User, OperationLog, UserRole, ConfigRelation, ConfigTemplate, ComplianceRule } from '../models';

export class DataStore {
  private static instance: DataStore;
  public clusters: Map<string, Cluster> = new Map();
  public configs: Map<string, Config> = new Map();
  public configVersions: Map<string, ConfigVersion[]> = new Map();
  public deployRecords: Map<string, DeployRecord> = new Map();
  public users: Map<string, User> = new Map();
  public operationLogs: OperationLog[] = [];
  public configRelations: Map<string, ConfigRelation[]> = new Map();
  public configTemplates: Map<string, ConfigTemplate> = new Map();
  public complianceRules: Map<string, ComplianceRule> = new Map();

  private constructor() {
    this.initMockData();
  }

  public static getInstance(): DataStore {
    if (!DataStore.instance) {
      DataStore.instance = new DataStore();
    }
    return DataStore.instance;
  }

  private initMockData() {
    const now = new Date();

    const user: User = {
      id: uuidv4(),
      username: 'admin',
      passwordHash: bcrypt.hashSync('admin123', 10),
      email: 'admin@example.com',
      role: 'admin',
      createdAt: now
    };
    this.users.set(user.id, user);

    const cluster1: Cluster = {
      id: uuidv4(),
      name: 'Kafka-Prod-Cluster',
      type: 'kafka',
      status: 'online',
      nodes: [
        { id: uuidv4(), clusterId: '', name: 'kafka-broker-01', host: '192.168.1.101', port: 9092, status: 'online', createdAt: now },
        { id: uuidv4(), clusterId: '', name: 'kafka-broker-02', host: '192.168.1.102', port: 9092, status: 'online', createdAt: now },
        { id: uuidv4(), clusterId: '', name: 'kafka-broker-03', host: '192.168.1.103', port: 9092, status: 'online', createdAt: now }
      ],
      config: { replicationFactor: 3, minInSyncReplicas: 2 },
      createdAt: now,
      updatedAt: now
    };
    cluster1.nodes.forEach(n => n.clusterId = cluster1.id);
    this.clusters.set(cluster1.id, cluster1);

    const cluster2: Cluster = {
      id: uuidv4(),
      name: 'RocketMQ-Test-Cluster',
      type: 'rocketmq',
      status: 'online',
      nodes: [
        { id: uuidv4(), clusterId: '', name: 'rocketmq-broker-01', host: '192.168.2.101', port: 10911, status: 'online', createdAt: now }
      ],
      config: { flushDiskType: 'ASYNC_FLUSH' },
      createdAt: now,
      updatedAt: now
    };
    cluster2.nodes.forEach(n => n.clusterId = cluster2.id);
    this.clusters.set(cluster2.id, cluster2);

    const config1: Config = {
      id: uuidv4(),
      clusterId: cluster1.id,
      type: 'topic',
      name: 'order-service-topic',
      content: { partitions: 12, replicationFactor: 3, retentionMs: 86400000 },
      version: 1,
      createdAt: now,
      updatedAt: now
    };
    this.configs.set(config1.id, config1);

    const config2: Config = {
      id: uuidv4(),
      clusterId: cluster1.id,
      type: 'consumer',
      name: 'order-consumer-group',
      content: { enableAutoCommit: false, autoOffsetReset: 'earliest', sessionTimeoutMs: 30000 },
      version: 2,
      createdAt: now,
      updatedAt: now
    };
    this.configs.set(config2.id, config2);

    const configVer: ConfigVersion = {
      id: uuidv4(),
      configId: config2.id,
      version: 1,
      content: { enableAutoCommit: true, autoOffsetReset: 'latest' },
      createdBy: user.id,
      createdAt: now,
      description: '初始版本配置'
    };
    this.configVersions.set(config2.id, [configVer]);

    const deployRecord: DeployRecord = {
      id: uuidv4(),
      configId: config1.id,
      clusterId: cluster1.id,
      nodeId: cluster1.nodes[0].id,
      status: 'success',
      createdBy: user.id,
      createdAt: now,
      result: '配置下发成功，所有节点已同步',
      isBatch: false,
      retryCount: 0
    };
    this.deployRecords.set(deployRecord.id, deployRecord);

    this.initSystemTemplates(user.id);
    this.initComplianceRules();
  }

  private initSystemTemplates(userId: string) {
    const now = new Date();

    const templates: ConfigTemplate[] = [
      {
        id: uuidv4(),
        name: '订单Topic标准模板',
        type: 'topic',
        description: '适用于订单服务的标准Topic配置，12分区，3副本',
        content: {
          partitions: 12,
          replicationFactor: 3,
          retentionMs: 86400000,
          cleanupPolicy: 'delete',
          minInSyncReplicas: 2
        },
        tags: ['标准', '订单', '高可靠'],
        isSystem: true,
        createdBy: userId,
        createdAt: now,
        updatedAt: now
      },
      {
        id: uuidv4(),
        name: '日志Topic高性能模板',
        type: 'topic',
        description: '适用于日志采集的高性能Topic配置，大分区',
        content: {
          partitions: 24,
          replicationFactor: 2,
          retentionMs: 259200000,
          cleanupPolicy: 'delete',
          compressionType: 'lz4'
        },
        tags: ['日志', '高性能', '大数据'],
        isSystem: true,
        createdBy: userId,
        createdAt: now,
        updatedAt: now
      },
      {
        id: uuidv4(),
        name: '消费组自动提交模板',
        type: 'consumer',
        description: '适用于高吞吐量场景的自动提交配置',
        content: {
          enableAutoCommit: true,
          autoCommitIntervalMs: 5000,
          autoOffsetReset: 'latest',
          sessionTimeoutMs: 30000,
          maxPollRecords: 500
        },
        tags: ['高吞吐', '自动提交'],
        isSystem: true,
        createdBy: userId,
        createdAt: now,
        updatedAt: now
      },
      {
        id: uuidv4(),
        name: '消费组手动提交模板',
        type: 'consumer',
        description: '适用于精确一次语义的手动提交配置',
        content: {
          enableAutoCommit: false,
          autoOffsetReset: 'earliest',
          sessionTimeoutMs: 60000,
          maxPollRecords: 100,
          enableAutoOffsetStore: false
        },
        tags: ['精确一次', '可靠', '手动提交'],
        isSystem: true,
        createdBy: userId,
        createdAt: now,
        updatedAt: now
      },
      {
        id: uuidv4(),
        name: 'Broker生产环境模板',
        type: 'broker',
        description: '生产环境Broker标准配置',
        content: {
          numNetworkThreads: 8,
          numIoThreads: 16,
          socketSendBufferBytes: 102400,
          socketReceiveBufferBytes: 102400,
          logFlushIntervalMessages: 10000
        },
        tags: ['生产环境', '标准'],
        isSystem: true,
        createdBy: userId,
        createdAt: now,
        updatedAt: now
      }
    ];

    templates.forEach(t => this.configTemplates.set(t.id, t));
  }

  private initComplianceRules() {
    const now = new Date();

    const rules: ComplianceRule[] = [
      {
        id: uuidv4(),
        name: 'Topic分区数最小限制',
        type: 'topic',
        field: 'partitions',
        operator: 'lt',
        value: 1,
        severity: 'error',
        message: 'Topic分区数不能小于1',
        enabled: true
      },
      {
        id: uuidv4(),
        name: 'Topic分区数过大警告',
        type: 'topic',
        field: 'partitions',
        operator: 'gt',
        value: 100,
        severity: 'warning',
        message: 'Topic分区数建议不超过100，过多分区会影响性能',
        enabled: true
      },
      {
        id: uuidv4(),
        name: '副本数范围检查',
        type: 'topic',
        field: 'replicationFactor',
        operator: 'range',
        value: [1, 5],
        severity: 'error',
        message: '副本数必须在1-5之间',
        enabled: true
      },
      {
        id: uuidv4(),
        name: '消息保留时间过短警告',
        type: 'topic',
        field: 'retentionMs',
        operator: 'lt',
        value: 3600000,
        severity: 'warning',
        message: '消息保留时间建议不小于1小时',
        enabled: true
      },
      {
        id: uuidv4(),
        name: '消息保留时间过长警告',
        type: 'topic',
        field: 'retentionMs',
        operator: 'gt',
        value: 2592000000,
        severity: 'warning',
        message: '消息保留时间建议不超过30天，避免存储压力过大',
        enabled: true
      },
      {
        id: uuidv4(),
        name: '消费组会话超时检查',
        type: 'consumer',
        field: 'sessionTimeoutMs',
        operator: 'range',
        value: [6000, 300000],
        severity: 'error',
        message: '会话超时时间必须在6秒-5分钟之间',
        enabled: true
      },
      {
        id: uuidv4(),
        name: '单次拉取记录数过大警告',
        type: 'consumer',
        field: 'maxPollRecords',
        operator: 'gt',
        value: 2000,
        severity: 'warning',
        message: '单次拉取记录数建议不超过2000，避免处理超时',
        enabled: true
      }
    ];

    rules.forEach(r => this.complianceRules.set(r.id, r));
  }

  addLog(log: Omit<OperationLog, 'id' | 'createdAt'>) {
    this.operationLogs.unshift({
      ...log,
      id: uuidv4(),
      createdAt: new Date()
    });
    if (this.operationLogs.length > 1000) {
      this.operationLogs = this.operationLogs.slice(0, 1000);
    }
  }
}

export const dataStore = DataStore.getInstance();
