import React, { useState, useEffect } from 'react';
import { Row, Col, Card, Statistic, List, Tag, Progress, Space } from 'antd';
import {
  ClusterOutlined,
  CheckCircleOutlined,
  SettingOutlined,
  DeploymentUnitOutlined
} from '@ant-design/icons';
import { dashboardApi } from '../services/api';
import { DashboardData, Cluster } from '../types';
import dayjs from 'dayjs';

const Dashboard: React.FC = () => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const response = await dashboardApi.getStats();
      setData(response.data);
    } catch (error) {
      console.error('加载仪表盘数据失败', error);
    } finally {
      setLoading(false);
    }
  };

  const getClusterStatusColor = (status: Cluster['status']) => {
    switch (status) {
      case 'online': return 'success';
      case 'offline': return 'error';
      case 'warning': return 'warning';
      default: return 'default';
    }
  };

  const getClusterStatusText = (status: Cluster['status']) => {
    switch (status) {
      case 'online': return '在线';
      case 'offline': return '离线';
      case 'warning': return '告警';
      default: return '未知';
    }
  };

  return (
    <div>
      <h2 style={{ marginBottom: 24 }}>仪表盘</h2>
      
      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col span={6}>
          <Card loading={loading}>
            <Statistic
              title="集群总数"
              value={data?.stats.totalClusters || 0}
              prefix={<ClusterOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card loading={loading}>
            <Statistic
              title="在线集群"
              value={data?.stats.onlineClusters || 0}
              prefix={<CheckCircleOutlined />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card loading={loading}>
            <Statistic
              title="配置项总数"
              value={data?.stats.totalConfigs || 0}
              prefix={<SettingOutlined />}
              valueStyle={{ color: '#722ed1' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card loading={loading}>
            <Statistic
              title="下发成功率"
              value={data?.stats.successRate || 0}
              suffix="%"
              prefix={<DeploymentUnitOutlined />}
              valueStyle={{ color: '#fa8c16' }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={16}>
        <Col span={12}>
          <Card title="集群概览" loading={loading}>
            <List
              dataSource={data?.clusters}
              renderItem={(cluster: Cluster) => (
                <List.Item
                  actions={[
                    <Tag color={getClusterStatusColor(cluster.status)}>
                      {getClusterStatusText(cluster.status)}
                    </Tag>
                  ]}
                >
                  <List.Item.Meta
                    title={cluster.name}
                    description={
                      <Space>
                        <Tag>{cluster.type.toUpperCase()}</Tag>
                        <span>{cluster.nodes.length} 个节点</span>
                      </Space>
                    }
                  />
                </List.Item>
              )}
            />
          </Card>
        </Col>
        <Col span={12}>
          <Card title="最近下发记录" loading={loading}>
            <List
              dataSource={data?.recentDeploys}
              renderItem={(record: any) => (
                <List.Item
                  actions={[
                    <Tag color={record.status === 'success' ? 'success' : 'warning'}>
                      {record.status === 'success' ? '成功' : '处理中'}
                    </Tag>
                  ]}
                >
                  <List.Item.Meta
                    title={record.isBatch ? '批量下发' : '单节点下发'}
                    description={dayjs(record.createdAt).format('YYYY-MM-DD HH:mm:ss')}
                  />
                </List.Item>
              )}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default Dashboard;
