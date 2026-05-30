import { Router, Response } from 'express';
import { templateService } from '../services/template.service';
import { auditService } from '../services/audit.service';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';
import { ConfigType } from '../models';

const router = Router();

router.use(authenticate);

router.get('/', (req: AuthRequest, res: Response) => {
  const { type, keyword } = req.query;
  
  let templates;
  if (keyword) {
    templates = templateService.searchTemplates(keyword as string, type as ConfigType);
  } else {
    templates = templateService.getAllTemplates(type as ConfigType);
  }
  
  res.json(templates);
});

router.get('/:id', (req: AuthRequest, res: Response) => {
  const template = templateService.getTemplateById(req.params.id);
  if (!template) {
    return res.status(404).json({ error: '模板不存在' });
  }
  res.json(template);
});

router.post('/', requireRole('admin', 'operator'), (req: AuthRequest, res: Response) => {
  const template = templateService.createTemplate(req.body, req.user!.id);
  
  auditService.logOperation(
    req.user!.id,
    req.user!.username,
    'CREATE',
    'template',
    template.id,
    req.ip || 'unknown',
    undefined,
    template as any
  );
  
  res.status(201).json(template);
});

router.put('/:id', requireRole('admin', 'operator'), (req: AuthRequest, res: Response) => {
  const beforeData = templateService.getTemplateById(req.params.id);
  const template = templateService.updateTemplate(req.params.id, req.body);
  
  if (!template) {
    return res.status(404).json({ error: '模板不存在或为系统模板，无法修改' });
  }
  
  auditService.logOperation(
    req.user!.id,
    req.user!.username,
    'UPDATE',
    'template',
    template.id,
    req.ip || 'unknown',
    beforeData as any,
    template as any
  );
  
  res.json(template);
});

router.delete('/:id', requireRole('admin'), (req: AuthRequest, res: Response) => {
  const beforeData = templateService.getTemplateById(req.params.id);
  const success = templateService.deleteTemplate(req.params.id);
  
  if (!success) {
    return res.status(404).json({ error: '模板不存在或为系统模板，无法删除' });
  }
  
  auditService.logOperation(
    req.user!.id,
    req.user!.username,
    'DELETE',
    'template',
    req.params.id,
    req.ip || 'unknown',
    beforeData as any,
    undefined
  );
  
  res.json({ message: '删除成功' });
});

router.post('/:id/apply', requireRole('admin', 'operator'), (req: AuthRequest, res: Response) => {
  const result = templateService.createConfigFromTemplate(
    req.params.id,
    req.body,
    req.user!.id
  );
  
  if (!result) {
    return res.status(404).json({ error: '模板不存在' });
  }
  
  auditService.logOperation(
    req.user!.id,
    req.user!.username,
    'APPLY_TEMPLATE',
    'template',
    req.params.id,
    req.ip || 'unknown',
    undefined,
    result as any
  );
  
  res.json(result);
});

export default router;
