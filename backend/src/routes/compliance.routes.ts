import { Router, Response } from 'express';
import { complianceService } from '../services/compliance.service';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';
import { ConfigType } from '../models';

const router = Router();

router.use(authenticate);

router.get('/rules', (req: AuthRequest, res: Response) => {
  const { type } = req.query;
  const rules = complianceService.getAllRules(type as ConfigType);
  res.json(rules);
});

router.get('/rules/:id', (req: AuthRequest, res: Response) => {
  const rule = complianceService.getRuleById(req.params.id);
  if (!rule) {
    return res.status(404).json({ error: '规则不存在' });
  }
  res.json(rule);
});

router.post('/rules', requireRole('admin'), (req: AuthRequest, res: Response) => {
  const rule = complianceService.createRule(req.body);
  res.status(201).json(rule);
});

router.put('/rules/:id', requireRole('admin'), (req: AuthRequest, res: Response) => {
  const rule = complianceService.updateRule(req.params.id, req.body);
  if (!rule) {
    return res.status(404).json({ error: '规则不存在' });
  }
  res.json(rule);
});

router.delete('/rules/:id', requireRole('admin'), (req: AuthRequest, res: Response) => {
  const success = complianceService.deleteRule(req.params.id);
  if (!success) {
    return res.status(404).json({ error: '规则不存在' });
  }
  res.json({ message: '删除成功' });
});

router.post('/validate', (req: AuthRequest, res: Response) => {
  const { type, content } = req.body;
  const result = complianceService.validateConfig(type, content);
  res.json(result);
});

router.post('/compare', (req: AuthRequest, res: Response) => {
  const { oldContent, newContent } = req.body;
  const result = complianceService.compareConfigs(oldContent, newContent);
  res.json(result);
});

router.post('/summary', (req: AuthRequest, res: Response) => {
  const { oldContent, newContent } = req.body;
  const summary = complianceService.generateChangeSummary(oldContent, newContent);
  res.json({ summary });
});

export default router;
