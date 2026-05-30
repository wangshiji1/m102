import { v4 as uuidv4 } from 'uuid';
import { dataStore } from '../data/store';
import { Config, ConfigType, ConfigVersion, ConfigRelation } from '../models';

export class ConfigService {
  getAllConfigs(clusterId?: string, type?: ConfigType): Config[] {
    let configs = Array.from(dataStore.configs.values());
    if (clusterId) {
      configs = configs.filter(c => c.clusterId === clusterId);
    }
    if (type) {
      configs = configs.filter(c => c.type === type);
    }
    return configs;
  }

  getConfigById(id: string): Config | undefined {
    return dataStore.configs.get(id);
  }

  createConfig(data: {
    clusterId: string;
    type: ConfigType;
    name: string;
    content: Record<string, any>;
  }, createdBy: string): Config {
    const now = new Date();
    const config: Config = {
      id: uuidv4(),
      clusterId: data.clusterId,
      type: data.type,
      name: data.name,
      content: data.content,
      version: 1,
      createdAt: now,
      updatedAt: now
    };
    dataStore.configs.set(config.id, config);

    this.createVersion(config.id, config.content, createdBy, '初始版本配置');
    return config;
  }

  updateConfig(id: string, content: Record<string, any>, createdBy: string, description?: string): Config | undefined {
    const config = dataStore.configs.get(id);
    if (!config) return undefined;

    this.createVersion(id, config.content, createdBy, description || `更新配置: ${config.name}`);

    const updated: Config = {
      ...config,
      content,
      version: config.version + 1,
      updatedAt: new Date()
    };
    dataStore.configs.set(id, updated);
    return updated;
  }

  deleteConfig(id: string): boolean {
    dataStore.configRelations.delete(id);
    const allRelations = Array.from(dataStore.configRelations.entries());
    for (const [key, relations] of allRelations) {
      dataStore.configRelations.set(key, relations.filter(r => r.targetConfigId !== id));
    }
    return dataStore.configs.delete(id);
  }

  private createVersion(configId: string, content: Record<string, any>, createdBy: string, description: string): ConfigVersion {
    const config = dataStore.configs.get(configId)!;
    const version: ConfigVersion = {
      id: uuidv4(),
      configId,
      version: config.version,
      content: { ...content },
      createdBy,
      createdAt: new Date(),
      description
    };

    const versions = dataStore.configVersions.get(configId) || [];
    versions.push(version);
    dataStore.configVersions.set(configId, versions);

    return version;
  }

  getConfigVersions(configId: string): ConfigVersion[] {
    return dataStore.configVersions.get(configId) || [];
  }

  getConfigVersion(configId: string, version: number): ConfigVersion | undefined {
    const versions = this.getConfigVersions(configId);
    return versions.find(v => v.version === version);
  }

  addConfigRelation(sourceConfigId: string, targetConfigId: string, relationType: ConfigRelation['relationType']): ConfigRelation {
    const relation: ConfigRelation = {
      sourceConfigId,
      targetConfigId,
      relationType,
      createdAt: new Date()
    };

    const relations = dataStore.configRelations.get(sourceConfigId) || [];
    relations.push(relation);
    dataStore.configRelations.set(sourceConfigId, relations);

    return relation;
  }

  getConfigRelations(configId: string): ConfigRelation[] {
    const directRelations = dataStore.configRelations.get(configId) || [];
    const inverseRelations: ConfigRelation[] = [];
    
    for (const [sourceId, relations] of dataStore.configRelations.entries()) {
      for (const rel of relations) {
        if (rel.targetConfigId === configId) {
          inverseRelations.push(rel);
        }
      }
    }
    
    return [...directRelations, ...inverseRelations];
  }

  removeConfigRelation(sourceConfigId: string, targetConfigId: string): boolean {
    const relations = dataStore.configRelations.get(sourceConfigId) || [];
    const filtered = relations.filter(r => r.targetConfigId !== targetConfigId);
    dataStore.configRelations.set(sourceConfigId, filtered);
    return filtered.length < relations.length;
  }

  rollbackToVersion(configId: string, version: number, createdBy: string, includeRelated: boolean = false): {
    mainConfig: Config | undefined;
    rolledBackConfigs: string[];
  } {
    const config = dataStore.configs.get(configId);
    const targetVersion = this.getConfigVersion(configId, version);
    
    if (!config || !targetVersion) {
      return { mainConfig: undefined, rolledBackConfigs: [] };
    }

    const rolledBackConfigs: string[] = [];

    this.createVersion(configId, config.content, createdBy, `回滚前版本 v${config.version}`);

    const rolledBack: Config = {
      ...config,
      content: { ...targetVersion.content },
      version: config.version + 1,
      updatedAt: new Date()
    };
    dataStore.configs.set(configId, rolledBack);
    rolledBackConfigs.push(configId);

    if (includeRelated) {
      const relations = this.getConfigRelations(configId);
      for (const relation of relations) {
        const relatedConfigId = relation.sourceConfigId === configId 
          ? relation.targetConfigId 
          : relation.sourceConfigId;
        
        const relatedConfig = this.getConfigById(relatedConfigId);
        if (relatedConfig) {
          const relatedTargetVersion = this.findVersionByTimestamp(
            relatedConfigId,
            targetVersion.createdAt
          );
          
          if (relatedTargetVersion) {
            this.createVersion(
              relatedConfigId,
              relatedConfig.content,
              createdBy,
              `关联回滚 - 主配置 v${version}`
            );

            const relatedRolledBack: Config = {
              ...relatedConfig,
              content: { ...relatedTargetVersion.content },
              version: relatedConfig.version + 1,
              updatedAt: new Date()
            };
            dataStore.configs.set(relatedConfigId, relatedRolledBack);
            rolledBackConfigs.push(relatedConfigId);
          }
        }
      }
    }

    return { mainConfig: rolledBack, rolledBackConfigs };
  }

  private findVersionByTimestamp(configId: string, targetTime: Date): ConfigVersion | undefined {
    const versions = this.getConfigVersions(configId);
    let closestVersion: ConfigVersion | undefined;
    let minDiff = Infinity;

    for (const version of versions) {
      const diff = Math.abs(version.createdAt.getTime() - targetTime.getTime());
      if (diff < minDiff) {
        minDiff = diff;
        closestVersion = version;
      }
    }

    return closestVersion;
  }

  compareVersions(configId: string, version1: number, version2: number): {
    version1: ConfigVersion;
    version2: ConfigVersion;
    differences: Record<string, { old: any; new: any }>;
  } | undefined {
    const v1 = this.getConfigVersion(configId, version1);
    const v2 = this.getConfigVersion(configId, version2);

    if (!v1 || !v2) return undefined;

    const differences: Record<string, { old: any; new: any }> = {};
    const allKeys = new Set([...Object.keys(v1.content), ...Object.keys(v2.content)]);

    allKeys.forEach(key => {
      if (JSON.stringify(v1.content[key]) !== JSON.stringify(v2.content[key])) {
        differences[key] = { old: v1.content[key], new: v2.content[key] };
      }
    });

    return { version1: v1, version2: v2, differences };
  }

  batchSyncToClusters(configId: string, targetClusterIds: string[], createdBy: string): {
    success: string[];
    failed: string[];
  } {
    const sourceConfig = this.getConfigById(configId);
    if (!sourceConfig) {
      return { success: [], failed: targetClusterIds };
    }

    const success: string[] = [];
    const failed: string[] = [];

    for (const clusterId of targetClusterIds) {
      try {
        const existingConfig = Array.from(dataStore.configs.values()).find(
          c => c.clusterId === clusterId && c.type === sourceConfig.type && c.name === sourceConfig.name
        );

        if (existingConfig) {
          this.updateConfig(existingConfig.id, sourceConfig.content, createdBy, `从集群同步: ${sourceConfig.clusterId}`);
        } else {
          this.createConfig({
            clusterId,
            type: sourceConfig.type,
            name: sourceConfig.name,
            content: { ...sourceConfig.content }
          }, createdBy);
        }
        success.push(clusterId);
      } catch (error) {
        failed.push(clusterId);
      }
    }

    return { success, failed };
  }
}

export const configService = new ConfigService();
