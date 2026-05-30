import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';

import authRoutes from './routes/auth.routes';
import clusterRoutes from './routes/cluster.routes';
import configRoutes from './routes/config.routes';
import logsRoutes from './routes/logs.routes';
import templateRoutes from './routes/template.routes';
import complianceRoutes from './routes/compliance.routes';
import { clusterService } from './services/cluster.service';
import { configService } from './services/config.service';
import { deployService } from './services/deploy.service';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(helmet());
app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/api/dashboard', (req, res) => {
  const clusters = clusterService.getAllClusters();
  const configs = configService.getAllConfigs();
  const deployRecords = deployService.getDeployRecords();

  const onlineClusters = clusters.filter(c => c.status === 'online').length;
  const configsByType: Record<string, number> = {};
  configs.forEach(c => {
    configsByType[c.type] = (configsByType[c.type] || 0) + 1;
  });

  const recentDeploys = deployRecords.slice(0, 10);
  const successRate = deployRecords.length > 0
    ? Math.round((deployRecords.filter(r => r.status === 'success').length / deployRecords.length) * 100)
    : 0;

  res.json({
    stats: {
      totalClusters: clusters.length,
      onlineClusters,
      totalConfigs: configs.length,
      totalDeploys: deployRecords.length,
      successRate
    },
    configsByType,
    recentDeploys,
    clusters: clusters.slice(0, 5)
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/clusters', clusterRoutes);
app.use('/api/configs', configRoutes);
app.use('/api/logs', logsRoutes);
app.use('/api/templates', templateRoutes);
app.use('/api/compliance', complianceRoutes);

app.use((req, res) => {
  res.status(404).json({ error: '接口不存在' });
});

app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error(err.stack);
  res.status(500).json({ error: '服务器内部错误' });
});

app.listen(PORT, () => {
  console.log(`🚀 消息中间件配置管理服务已启动`);
  console.log(`📍 服务地址: http://localhost:${PORT}`);
  console.log(`📚 API 文档: http://localhost:${PORT}/api/health`);
  console.log(`🔐 默认账号: admin / admin123`);
});

export default app;
