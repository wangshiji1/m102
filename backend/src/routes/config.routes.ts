import { Router, Response } from 'express';
import { configService } from '../services/config.service';
import { deployService } from '../services/deploy.service';
import { auditService } from '../services/audit.service';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';
import { ConfigType } from '../models';

const router = Router();

router.use(authenticate);

router.get('/', (req: AuthRequest, res: Response) => {
  const { clusterId, type } = req.query;
  const configs = configService.getAllConfigs(
    clusterId as string,
    type as ConfigType
  );
  res.json(configs);
});

router.get('/:id', (req: AuthRequest, res: Response) => {
  const config = configService.getConfigById(req.params.id);
  if (!config) {
    return res.status(404).json({ error: '配置不存在' });
  }
  res.json(config);
});

router.post('/', requireRole('admin', 'operator'), (req: AuthRequest, res: Response) => {
  const config = configService.createConfig(req.body, req.user!.id);
  
  auditService.logOperation(
    req.user!.id,
    req.user!.username,
    'CREATE',
    'config',
    config.id,
    req.ip || 'unknown',
    undefined,
    config as any
  );
  
  res.status(201).json(config);
});

router.put('/:id', requireRole('admin', 'operator'), (req: AuthRequest, res: Response) => {
  const beforeData = configService.getConfigById(req.params.id);
  const { content, description } = req.body;
  const config = configService.updateConfig(req.params.id, content, req.user!.id, description);
  
  if (!config) {
    return res.status(404).json({ error: '配置不存在' });
  }
  
  auditService.logOperation(
    req.user!.id,
    req.user!.username,
    'UPDATE',
    'config',
    config.id,
    req.ip || 'unknown',
    beforeData as any,
    config as any
  );
  
  res.json(config);
});

router.delete('/:id', requireRole('admin'), (req: AuthRequest, res: Response) => {
  const beforeData = configService.getConfigById(req.params.id);
  const success = configService.deleteConfig(req.params.id);
  
  if (!success) {
    return res.status(404).json({ error: '配置不存在' });
  }
  
  auditService.logOperation(
    req.user!.id,
    req.user!.username,
    'DELETE',
    'config',
    req.params.id,
    req.ip || 'unknown',
    beforeData as any,
    undefined
  );
  
  res.json({ message: '删除成功' });
});

router.get('/:id/versions', (req: AuthRequest, res: Response) => {
  const versions = configService.getConfigVersions(req.params.id);
  res.json(versions);
});

router.get('/:id/versions/:version', (req: AuthRequest, res: Response) => {
  const version = configService.getConfigVersion(req.params.id, parseInt(req.params.version));
  if (!version) {
    return res.status(404).json({ error: '版本不存在' });
  }
  res.json(version);
});

router.post('/:id/rollback', requireRole('admin', 'operator'), (req: AuthRequest, res: Response) => {
  const { version, includeRelated } = req.body;
  const beforeData = configService.getConfigById(req.params.id);
  const result = configService.rollbackToVersion(req.params.id, version, req.user!.id, includeRelated);
  
  if (!result.mainConfig) {
    return res.status(404).json({ error: '配置或版本不存在' });
  }
  
  auditService.logOperation(
    req.user!.id,
    req.user!.username,
    'ROLLBACK',
    'config',
    req.params.id,
    req.ip || 'unknown',
    beforeData as any,
    { ...result.mainConfig, rolledBackConfigs: result.rolledBackConfigs } as any
  );
  
  res.json(result);
});

router.get('/:id/compare', (req: AuthRequest, res: Response) => {
  const { v1, v2 } = req.query;
  const result = configService.compareVersions(
    req.params.id,
    parseInt(v1 as string),
    parseInt(v2 as string)
  );
  
  if (!result) {
    return res.status(404).json({ error: '版本不存在' });
  }
  
  res.json(result);
});

router.post('/:id/deploy', requireRole('admin', 'operator'), async (req: AuthRequest, res: Response) => {
  const { nodeId, clusterId, batch } = req.body;
  let record;
  
  if (batch) {
    record = await deployService.deployToCluster(req.params.id, clusterId, req.user!.id);
  } else {
    record = await deployService.deployToNode(req.params.id, nodeId, clusterId, req.user!.id);
  }
  
  auditService.logOperation(
    req.user!.id,
    req.user!.username,
    batch ? 'DEPLOY_CLUSTER' : 'DEPLOY_NODE',
    'config',
    req.params.id,
    req.ip || 'unknown',
    undefined,
    record as any
  );
  
  res.json(record);
});

router.get('/:id/deploy-records', (req: AuthRequest, res: Response) => {
  const records = deployService.getDeployRecords(req.params.id);
  res.json(records);
});

router.get('/deploy/:recordId/status', (req: AuthRequest, res: Response) => {
  const status = deployService.getDeployStatus(req.params.recordId);
  res.json(status);
});

router.post('/deploy/:recordId/retry', requireRole('admin', 'operator'), async (req: AuthRequest, res: Response) => {
  try {
    const record = await deployService.retryFailedNodes(req.params.recordId, req.user!.id);
    res.json(record);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.get('/:id/relations', (req: AuthRequest, res: Response) => {
  const relations = configService.getConfigRelations(req.params.id);
  res.json(relations);
});

router.post('/:id/relations', requireRole('admin', 'operator'), (req: AuthRequest, res: Response) => {
  const { targetConfigId, relationType } = req.body;
  const relation = configService.addConfigRelation(req.params.id, targetConfigId, relationType);
  res.json(relation);
});

router.delete('/:id/relations/:targetId', requireRole('admin', 'operator'), (req: AuthRequest, res: Response) => {
  const success = configService.removeConfigRelation(req.params.id, req.params.targetId);
  res.json({ success });
});

router.post('/:id/sync-clusters', requireRole('admin', 'operator'), (req: AuthRequest, res: Response) => {
  const { targetClusterIds } = req.body;
  const result = configService.batchSyncToClusters(req.params.id, targetClusterIds, req.user!.id);
  
  auditService.logOperation(
    req.user!.id,
    req.user!.username,
    'SYNC_CLUSTERS',
    'config',
    req.params.id,
    req.ip || 'unknown',
    undefined,
    result as any
  );
  
  res.json(result);
});

export default router;
