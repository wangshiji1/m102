import { Router, Response } from 'express';
import { clusterService } from '../services/cluster.service';
import { auditService } from '../services/audit.service';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/', (req: AuthRequest, res: Response) => {
  const clusters = clusterService.getAllClusters();
  res.json(clusters);
});

router.get('/:id', (req: AuthRequest, res: Response) => {
  const cluster = clusterService.getClusterById(req.params.id);
  if (!cluster) {
    return res.status(404).json({ error: '集群不存在' });
  }
  res.json(cluster);
});

router.post('/', requireRole('admin', 'operator'), (req: AuthRequest, res: Response) => {
  const cluster = clusterService.createCluster(req.body);
  
  auditService.logOperation(
    req.user!.id,
    req.user!.username,
    'CREATE',
    'cluster',
    cluster.id,
    req.ip || 'unknown',
    undefined,
    cluster as any
  );
  
  res.status(201).json(cluster);
});

router.put('/:id', requireRole('admin', 'operator'), (req: AuthRequest, res: Response) => {
  const beforeData = clusterService.getClusterById(req.params.id);
  const cluster = clusterService.updateCluster(req.params.id, req.body);
  
  if (!cluster) {
    return res.status(404).json({ error: '集群不存在' });
  }
  
  auditService.logOperation(
    req.user!.id,
    req.user!.username,
    'UPDATE',
    'cluster',
    cluster.id,
    req.ip || 'unknown',
    beforeData as any,
    cluster as any
  );
  
  res.json(cluster);
});

router.delete('/:id', requireRole('admin'), (req: AuthRequest, res: Response) => {
  const beforeData = clusterService.getClusterById(req.params.id);
  const success = clusterService.deleteCluster(req.params.id);
  
  if (!success) {
    return res.status(404).json({ error: '集群不存在' });
  }
  
  auditService.logOperation(
    req.user!.id,
    req.user!.username,
    'DELETE',
    'cluster',
    req.params.id,
    req.ip || 'unknown',
    beforeData as any,
    undefined
  );
  
  res.json({ message: '删除成功' });
});

router.get('/:id/health', (req: AuthRequest, res: Response) => {
  const health = clusterService.checkHealth(req.params.id);
  res.json(health);
});

router.post('/:id/nodes', requireRole('admin', 'operator'), (req: AuthRequest, res: Response) => {
  const node = clusterService.addNode(req.params.id, req.body);
  if (!node) {
    return res.status(404).json({ error: '集群不存在' });
  }
  
  auditService.logOperation(
    req.user!.id,
    req.user!.username,
    'ADD_NODE',
    'cluster',
    req.params.id,
    req.ip || 'unknown',
    undefined,
    node as any
  );
  
  res.status(201).json(node);
});

router.delete('/:id/nodes/:nodeId', requireRole('admin'), (req: AuthRequest, res: Response) => {
  const success = clusterService.removeNode(req.params.id, req.params.nodeId);
  if (!success) {
    return res.status(404).json({ error: '集群或节点不存在' });
  }
  
  auditService.logOperation(
    req.user!.id,
    req.user!.username,
    'REMOVE_NODE',
    'cluster',
    req.params.id,
    req.ip || 'unknown',
    { nodeId: req.params.nodeId } as any,
    undefined
  );
  
  res.json({ message: '节点删除成功' });
});

export default router;
