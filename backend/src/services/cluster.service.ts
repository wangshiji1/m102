import { v4 as uuidv4 } from 'uuid';
import { dataStore } from '../data/store';
import { Cluster, ClusterType, Node } from '../models';

export class ClusterService {
  getAllClusters(): Cluster[] {
    return Array.from(dataStore.clusters.values());
  }

  getClusterById(id: string): Cluster | undefined {
    return dataStore.clusters.get(id);
  }

  createCluster(data: {
    name: string;
    type: ClusterType;
    config: Record<string, any>;
  }): Cluster {
    const now = new Date();
    const cluster: Cluster = {
      id: uuidv4(),
      name: data.name,
      type: data.type,
      status: 'offline',
      nodes: [],
      config: data.config || {},
      createdAt: now,
      updatedAt: now
    };
    dataStore.clusters.set(cluster.id, cluster);
    return cluster;
  }

  updateCluster(id: string, data: Partial<Cluster>): Cluster | undefined {
    const cluster = dataStore.clusters.get(id);
    if (!cluster) return undefined;

    const updated: Cluster = {
      ...cluster,
      ...data,
      updatedAt: new Date()
    };
    dataStore.clusters.set(id, updated);
    return updated;
  }

  deleteCluster(id: string): boolean {
    return dataStore.clusters.delete(id);
  }

  addNode(clusterId: string, nodeData: { name: string; host: string; port: number }): Node | undefined {
    const cluster = dataStore.clusters.get(clusterId);
    if (!cluster) return undefined;

    const node: Node = {
      id: uuidv4(),
      clusterId,
      name: nodeData.name,
      host: nodeData.host,
      port: nodeData.port,
      status: 'offline',
      createdAt: new Date()
    };
    cluster.nodes.push(node);
    cluster.updatedAt = new Date();
    return node;
  }

  removeNode(clusterId: string, nodeId: string): boolean {
    const cluster = dataStore.clusters.get(clusterId);
    if (!cluster) return false;

    const index = cluster.nodes.findIndex(n => n.id === nodeId);
    if (index === -1) return false;

    cluster.nodes.splice(index, 1);
    cluster.updatedAt = new Date();
    return true;
  }

  checkHealth(id: string): { status: string; details: Record<string, any> } {
    const cluster = dataStore.clusters.get(id);
    if (!cluster) {
      return { status: 'unknown', details: {} };
    }

    const onlineNodes = cluster.nodes.filter(n => n.status === 'online').length;
    const totalNodes = cluster.nodes.length;
    const healthStatus = onlineNodes === totalNodes ? 'healthy' : 
                         onlineNodes > 0 ? 'degraded' : 'offline';

    return {
      status: healthStatus,
      details: {
        onlineNodes,
        totalNodes,
        nodeStatuses: cluster.nodes.map(n => ({ id: n.id, name: n.name, status: n.status }))
      }
    };
  }
}

export const clusterService = new ClusterService();
