export type ClusterType = 'kafka' | 'rocketmq' | 'pulsar' | 'rabbitmq';
export type ConfigType = 'broker' | 'topic' | 'consumer' | 'acl';
export type DeployStatus = 'pending' | 'success' | 'failed' | 'deploying';
export type UserRole = 'admin' | 'operator' | 'viewer';

export interface Cluster {
  id: string;
  name: string;
  type: ClusterType;
  status: 'online' | 'offline' | 'warning';
  nodes: Node[];
  config: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export interface Node {
  id: string;
  clusterId: string;
  name: string;
  host: string;
  port: number;
  status: 'online' | 'offline';
  createdAt: string;
}

export interface Config {
  id: string;
  clusterId: string;
  type: ConfigType;
  name: string;
  content: Record<string, any>;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface ConfigVersion {
  id: string;
  configId: string;
  version: number;
  content: Record<string, any>;
  createdBy: string;
  createdAt: string;
  description: string;
}

export interface DeployRecord {
  id: string;
  configId: string;
  nodeId?: string;
  clusterId: string;
  status: DeployStatus;
  createdBy: string;
  createdAt: string;
  completedAt?: string;
  result: string;
  isBatch: boolean;
  retryCount: number;
  totalNodes?: number;
  completedNodes?: number;
  failedNodes?: string[];
  nodeDetails?: NodeDeployDetail[];
}

export interface NodeDeployDetail {
  nodeId: string;
  nodeName: string;
  status: DeployStatus;
  startedAt?: string;
  completedAt?: string;
  result: string;
  retryCount: number;
}

export interface ConfigRelation {
  sourceConfigId: string;
  targetConfigId: string;
  relationType: 'dependency' | 'consumer_group' | 'acl_binding';
  createdAt: string;
}

export interface ConfigTemplate {
  id: string;
  name: string;
  type: ConfigType;
  description: string;
  content: Record<string, any>;
  tags: string[];
  isSystem: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ComplianceRule {
  id: string;
  name: string;
  type: ConfigType;
  field: string;
  operator: 'gt' | 'lt' | 'eq' | 'ne' | 'contains' | 'not_contains' | 'range';
  value: any;
  severity: 'warning' | 'error';
  message: string;
  enabled: boolean;
}

export interface ComplianceResult {
  valid: boolean;
  violations: {
    ruleId: string;
    ruleName: string;
    severity: 'warning' | 'error';
    message: string;
    field: string;
    actualValue: any;
  }[];
}

export interface ConfigDiff {
  added: string[];
  removed: string[];
  modified: {
    field: string;
    oldValue: any;
    newValue: any;
  }[];
  allChanges: {
    field: string;
    type: 'added' | 'removed' | 'modified';
    oldValue?: any;
    newValue?: any;
  }[];
}

export interface User {
  id: string;
  username: string;
  email: string;
  role: UserRole;
}

export interface OperationLog {
  id: string;
  userId: string;
  username: string;
  operation: string;
  resourceType: string;
  resourceId: string;
  beforeData?: Record<string, any>;
  afterData?: Record<string, any>;
  createdAt: string;
  ipAddress: string;
}

export interface DashboardData {
  stats: {
    totalClusters: number;
    onlineClusters: number;
    totalConfigs: number;
    totalDeploys: number;
    successRate: number;
  };
  configsByType: Record<string, number>;
  recentDeploys: DeployRecord[];
  clusters: Cluster[];
}
