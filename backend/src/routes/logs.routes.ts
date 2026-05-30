import { Router, Response } from 'express';
import { auditService } from '../services/audit.service';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/', (req: AuthRequest, res: Response) => {
  const page = parseInt(req.query.page as string) || 1;
  const pageSize = parseInt(req.query.pageSize as string) || 20;
  const { userId, operation, resourceType, startDate, endDate } = req.query;

  const result = auditService.getLogs(page, pageSize, {
    userId: userId as string,
    operation: operation as string,
    resourceType: resourceType as string,
    startDate: startDate ? new Date(startDate as string) : undefined,
    endDate: endDate ? new Date(endDate as string) : undefined
  });

  res.json(result);
});

router.get('/:id', (req: AuthRequest, res: Response) => {
  const log = auditService.getLogById(req.params.id);
  if (!log) {
    return res.status(404).json({ error: '日志不存在' });
  }
  res.json(log);
});

export default router;
