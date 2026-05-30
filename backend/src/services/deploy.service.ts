import { v4 as uuidv4 } from 'uuid';
import { dataStore } from '../data/store';
import { DeployRecord, NodeDeployDetail, Config, Node } from '../models';

const MAX_RETRY_COUNT = 3;
const DEPLOY_TIMEOUT = 30000;
const RETRY_DELAY = 2000;

interface DeployTask {
  recordId: string;
  configId: string;
  clusterId: string;
  createdBy: string;
  nodeIds: string[];
  isBatch: boolean;
}

class DeployQueue {
  private tasks: DeployTask[] = [];
  private processing: Set<string> = new Set();
  private concurrency = 3;

  addTask(task: DeployTask) {
    this.tasks.push(task);
    this.processNext();
  }

  private async processNext() {
    while (this.processing.size < this.concurrency && this.tasks.length > 0) {
      const task = this.tasks.shift();
      if (task && !this.processing.has(task.recordId)) {
        this.processing.add(task.recordId);
        this.processTask(task).finally(() => {
          this.processing.delete(task.recordId);
          this.processNext();
        });
      }
    }
  }

  private async processTask(task: DeployTask) {
    const record = dataStore.deployRecords.get(task.recordId);
    if (!record) return;

    const cluster = dataStore.clusters.get(task.clusterId);
    if (!cluster) return;

    const config = dataStore.configs.get(task.configId);
    if (!config) return;

    record.status = 'deploying';
    record.totalNodes = task.nodeIds.length;
    record.completedNodes = 0;
    record.nodeDetails = [];
    dataStore.deployRecords.set(record.id, record);

    const results = await Promise.allSettled(
      task.nodeIds.map(nodeId => 
        this.deployToSingleNodeWithRetry(record.id, config, cluster, nodeId)
      )
    );

    const successCount = results.filter(r => r.status === 'fulfilled').length;
    const failedCount = results.filter(r => r.status === 'rejected').length;

    record.completedNodes = successCount;
    record.completedAt = new Date();
    
    if (failedCount === 0) {
      record.status = 'success';
      record.result = `批量下发成功，${successCount}/${task.nodeIds.length} 个节点已同步`;
    } else if (successCount > 0) {
      record.status = 'success';
      record.result = `部分成功，${successCount} 个节点成功，${failedCount} 个节点失败`;
      record.failedNodes = results
        .map((r, i) => r.status === 'rejected' ? task.nodeIds[i] : null)
        .filter(Boolean) as string[];
    } else {
      record.status = 'failed';
      record.result = `下发失败，${failedCount} 个节点全部失败`;
    }

    dataStore.deployRecords.set(record.id, record);
  }

  private async deployToSingleNodeWithRetry(
    recordId: string,
    config: Config,
    cluster: any,
    nodeId: string
  ): Promise<boolean> {
    const node = cluster.nodes.find((n: Node) => n.id === nodeId);
    if (!node) throw new Error('节点不存在');

    const record = dataStore.deployRecords.get(recordId);
    if (!record) throw new Error('记录不存在');

    let nodeDetail: NodeDeployDetail = {
      nodeId,
      nodeName: node.name,
      status: 'deploying',
      startedAt: new Date(),
      result: '',
      retryCount: 0
    };

    record.nodeDetails = record.nodeDetails || [];
    record.nodeDetails.push(nodeDetail);
    dataStore.deployRecords.set(recordId, record);

    for (let attempt = 0; attempt <= MAX_RETRY_COUNT; attempt++) {
      try {
        nodeDetail.retryCount = attempt;
        nodeDetail.status = 'deploying';
        
        await this.simulateNodeDeploy(config, node, attempt);
        
        nodeDetail.status = 'success';
        nodeDetail.completedAt = new Date();
        nodeDetail.result = `下发成功${attempt > 0 ? `（重试${attempt}次）` : ''}`;
        record.completedNodes = (record.completedNodes || 0) + 1;
        dataStore.deployRecords.set(recordId, record);
        
        return true;
      } catch (error: any) {
        nodeDetail.result = error.message;
        if (attempt < MAX_RETRY_COUNT) {
          await new Promise(resolve => setTimeout(resolve, RETRY_DELAY * (attempt + 1)));
        }
      }
    }

    nodeDetail.status = 'failed';
    nodeDetail.completedAt = new Date();
    dataStore.deployRecords.set(recordId, record);
    throw new Error(`重试${MAX_RETRY_COUNT}次后仍然失败`);
  }

  private async simulateNodeDeploy(config: Config, node: Node, attempt: number): Promise<void> {
    const baseTime = 500 + Math.random() * 1000;
    await new Promise(resolve => setTimeout(resolve, baseTime));

    const failureRate = 0.05 / (attempt + 1);
    if (Math.random() < failureRate) {
      throw new Error('网络超时，请重试');
    }
  }
}

const deployQueue = new DeployQueue();

export class DeployService {
  async deployToNode(
    configId: string,
    nodeId: string,
    clusterId: string,
    createdBy: string
  ): Promise<DeployRecord> {
    const record: DeployRecord = {
      id: uuidv4(),
      configId,
      nodeId,
      clusterId,
      status: 'pending',
      createdBy,
      createdAt: new Date(),
      result: '',
      isBatch: false,
      retryCount: 0,
      totalNodes: 1
    };
    dataStore.deployRecords.set(record.id, record);

    deployQueue.addTask({
      recordId: record.id,
      configId,
      clusterId,
      createdBy,
      nodeIds: [nodeId],
      isBatch: false
    });

    return record;
  }

  async deployToCluster(
    configId: string,
    clusterId: string,
    createdBy: string,
    nodeIds?: string[]
  ): Promise<DeployRecord> {
    const cluster = dataStore.clusters.get(clusterId);
    if (!cluster) {
      throw new Error('集群不存在');
    }

    const targetNodeIds = nodeIds || cluster.nodes.map(n => n.id);

    if (targetNodeIds.length === 0) {
      throw new Error('没有可下发的节点');
    }

    const record: DeployRecord = {
      id: uuidv4(),
      configId,
      clusterId,
      status: 'pending',
      createdBy,
      createdAt: new Date(),
      result: '',
      isBatch: true,
      retryCount: 0,
      totalNodes: targetNodeIds.length,
      completedNodes: 0
    };
    dataStore.deployRecords.set(record.id, record);

    deployQueue.addTask({
      recordId: record.id,
      configId,
      clusterId,
      createdBy,
      nodeIds: targetNodeIds,
      isBatch: true
    });

    return record;
  }

  getDeployStatus(recordId: string): {
    record: DeployRecord | undefined;
    progress: number;
    estimatedTime?: number;
  } {
    const record = dataStore.deployRecords.get(recordId);
    if (!record) {
      return { record: undefined, progress: 0 };
    }

    const total = record.totalNodes || 1;
    const completed = record.completedNodes || 0;
    const progress = Math.round((completed / total) * 100);

    return { record, progress };
  }

  getDeployRecords(configId?: string, clusterId?: string): DeployRecord[] {
    let records = Array.from(dataStore.deployRecords.values());
    if (configId) {
      records = records.filter(r => r.configId === configId);
    }
    if (clusterId) {
      records = records.filter(r => r.clusterId === clusterId);
    }
    return records.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  getDeployRecord(id: string): DeployRecord | undefined {
    return dataStore.deployRecords.get(id);
  }

  async retryFailedNodes(recordId: string, createdBy: string): Promise<DeployRecord> {
    const record = dataStore.deployRecords.get(recordId);
    if (!record) {
      throw new Error('下发记录不存在');
    }

    if (!record.failedNodes || record.failedNodes.length === 0) {
      throw new Error('没有失败的节点需要重试');
    }

    const newRecord: DeployRecord = {
      id: uuidv4(),
      configId: record.configId,
      clusterId: record.clusterId,
      status: 'pending',
      createdBy,
      createdAt: new Date(),
      result: '',
      isBatch: true,
      retryCount: (record.retryCount || 0) + 1,
      totalNodes: record.failedNodes.length,
      completedNodes: 0
    };
    dataStore.deployRecords.set(newRecord.id, newRecord);

    deployQueue.addTask({
      recordId: newRecord.id,
      configId: record.configId,
      clusterId: record.clusterId,
      createdBy,
      nodeIds: record.failedNodes,
      isBatch: true
    });

    return newRecord;
  }
}

export const deployService = new DeployService();
